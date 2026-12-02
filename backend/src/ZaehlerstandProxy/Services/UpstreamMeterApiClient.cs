using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ZaehlerstandProxy.Models;

namespace ZaehlerstandProxy.Services;

/// <summary>
/// Outcome of an upstream HTTP call with mapped status code and optional error details.
/// </summary>
public sealed record UpstreamResult<T>(
    bool IsSuccess,
    int StatusCode,
    T? Data,
    ApiErrorDto? Error)
{
    public static UpstreamResult<T> Success(int statusCode, T data) =>
        new(true, statusCode, data, null);

    public static UpstreamResult<T> Failure(int statusCode, ApiErrorDto error) =>
        new(false, statusCode, default, error);
}

/// <summary>
/// Typed HTTP client for forwarding meter and reading requests to the upstream mock API.
/// </summary>
public sealed class UpstreamMeterApiClient(HttpClient httpClient, ILogger<UpstreamMeterApiClient> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public Task<UpstreamResult<IReadOnlyList<MeterDto>>> GetMetersAsync(
        string? energyType,
        CancellationToken cancellationToken)
    {
        var path = string.IsNullOrEmpty(energyType)
            ? "meters"
            : $"meters?energyType={Uri.EscapeDataString(energyType)}";

        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        return SendAsync<IReadOnlyList<MeterDto>>(request, cancellationToken);
    }

    public Task<UpstreamResult<IReadOnlyList<ReadingDto>>> GetReadingsAsync(
        int meterId,
        CancellationToken cancellationToken)
    {
        var path = $"meters/{meterId}/readings?_sort=readAt&_order=desc";
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        return SendAsync<IReadOnlyList<ReadingDto>>(request, cancellationToken);
    }

    public Task<UpstreamResult<ReadingDto>> CreateReadingAsync(
        int meterId,
        CreateReadingRequest payload,
        CancellationToken cancellationToken)
    {
        var path = $"meters/{meterId}/readings";
        using var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(payload, options: JsonOptions),
        };
        return SendAsync<ReadingDto>(request, cancellationToken);
    }

    private async Task<UpstreamResult<T>> SendAsync<T>(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        try
        {
            using var response = await httpClient.SendAsync(
                request,
                HttpCompletionOption.ResponseHeadersRead,
                cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var error = await ReadErrorOrFallbackAsync(response, cancellationToken);
                return UpstreamResult<T>.Failure((int)response.StatusCode, error);
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            var data = await JsonSerializer.DeserializeAsync<T>(stream, JsonOptions, cancellationToken);
            if (data is null)
            {
                logger.LogWarning("Upstream returned null JSON payload for {Method} {Uri}", request.Method, request.RequestUri);
                return UpstreamResult<T>.Failure(
                    StatusCodes.Status502BadGateway,
                    new ApiErrorDto("UPSTREAM_INVALID_RESPONSE", "Ungültige Antwort vom Zähler-Dienst."));
            }

            return UpstreamResult<T>.Success((int)response.StatusCode, data);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Upstream request timed out for {Method} {Uri}", request.Method, request.RequestUri);
            return UpstreamResult<T>.Failure(
                StatusCodes.Status504GatewayTimeout,
                new ApiErrorDto("UPSTREAM_TIMEOUT", "Zeitüberschreitung bei der Anfrage an den Zähler-Dienst."));
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "Upstream network failure for {Method} {Uri}", request.Method, request.RequestUri);
            return UpstreamResult<T>.Failure(
                StatusCodes.Status502BadGateway,
                new ApiErrorDto("UPSTREAM_ERROR", "Der Zähler-Dienst ist derzeit nicht erreichbar."));
        }
        catch (JsonException ex)
        {
            logger.LogWarning(ex, "Upstream returned malformed JSON for {Method} {Uri}", request.Method, request.RequestUri);
            return UpstreamResult<T>.Failure(
                StatusCodes.Status502BadGateway,
                new ApiErrorDto("UPSTREAM_INVALID_RESPONSE", "Ungültige Antwort vom Zähler-Dienst."));
        }
    }

    private static async Task<ApiErrorDto> ReadErrorOrFallbackAsync(
        HttpResponseMessage response,
        CancellationToken cancellationToken)
    {
        var rawBody = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!string.IsNullOrWhiteSpace(rawBody))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<ApiErrorDto>(rawBody, JsonOptions);
                if (parsed is not null &&
                    !string.IsNullOrWhiteSpace(parsed.Error) &&
                    !string.IsNullOrWhiteSpace(parsed.Message))
                {
                    return parsed;
                }
            }
            catch (JsonException)
            {
                // Non-JSON upstream error body; fall through to standard error mapping.
            }
        }

        return response.StatusCode switch
        {
            HttpStatusCode.ServiceUnavailable => new ApiErrorDto(
                "SERVICE_UNAVAILABLE",
                "Der Dienst ist vorübergehend nicht erreichbar."),
            HttpStatusCode.NotFound => new ApiErrorDto(
                "NOT_FOUND",
                "Die angeforderte Ressource wurde nicht gefunden."),
            _ => new ApiErrorDto(
                "UPSTREAM_ERROR",
                $"Fehler vom Zähler-Dienst (HTTP {(int)response.StatusCode})."),
        };
    }
}
