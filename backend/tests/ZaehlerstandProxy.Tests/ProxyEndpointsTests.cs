using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using ZaehlerstandProxy.Models;
using ZaehlerstandProxy.Services;

namespace ZaehlerstandProxy.Tests;

public sealed class ProxyEndpointsTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task GetHealth_ReturnsOkStatus()
    {
        var handler = new StubHttpMessageHandler((_, _) =>
            throw new InvalidOperationException("Upstream should not be called for /health."));

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var payload = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        Assert.Equal("ok", payload.GetProperty("status").GetString());
    }

    [Fact]
    public async Task GetMeters_ForwardsMetersAndEnergyTypeFilter()
    {
        var meters = new[]
        {
            new MeterDto(1, "1ESY1160123456", "gas", "m³", "Musterstraße 12", "Wohnung"),
        };

        var handler = new StubHttpMessageHandler((req, _) =>
        {
            Assert.Equal(HttpMethod.Get, req.Method);
            Assert.Equal("/api/meters?energyType=gas", req.RequestUri?.PathAndQuery);
            return Task.FromResult(JsonResponse(HttpStatusCode.OK, meters));
        });

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/meters?energyType=gas");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<List<MeterDto>>(JsonOptions);
        Assert.NotNull(result);
        Assert.Single(result);
        Assert.Equal("gas", result[0].EnergyType);
    }

    [Fact]
    public async Task GetMeters_InvalidEnergyType_Returns400WithoutCallingUpstream()
    {
        var handler = new StubHttpMessageHandler((_, _) =>
            throw new InvalidOperationException("Upstream should not be called for invalid energyType."));

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/meters?energyType=water");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("VALIDATION_ERROR", error.Error);
        Assert.Equal("energyType", error.Field);
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task GetReadings_SortsDescendingByReadAtThenId()
    {
        var upstreamReadings = new[]
        {
            new ReadingDto(1, 1, 10234.5, "2025-12-31", "customer"),
            new ReadingDto(3, 1, 9120.0, "2025-06-30", "estimated"),
            new ReadingDto(2, 1, 11820.1, "2026-06-30", "customer"),
            new ReadingDto(4, 1, 11900.0, "2026-06-30", "technician"),
        };

        var handler = new StubHttpMessageHandler((req, _) =>
        {
            Assert.Equal("/api/meters/1/readings?_sort=readAt&_order=desc", req.RequestUri?.PathAndQuery);
            return Task.FromResult(JsonResponse(HttpStatusCode.OK, upstreamReadings));
        });

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/meters/1/readings");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<List<ReadingDto>>(JsonOptions);
        Assert.NotNull(result);
        Assert.Equal([4, 2, 1, 3], result.Select(r => r.Id));
    }

    [Fact]
    public async Task GetReadings_Upstream503_Preserves503AndApiError()
    {
        var upstreamError = new ApiErrorDto("SERVICE_UNAVAILABLE", "Der Dienst ist vorübergehend nicht erreichbar.");
        var handler = new StubHttpMessageHandler((req, _) =>
        {
            Assert.Equal("/api/meters/3/readings?_sort=readAt&_order=desc", req.RequestUri?.PathAndQuery);
            return Task.FromResult(JsonResponse(HttpStatusCode.ServiceUnavailable, upstreamError));
        });

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/meters/3/readings");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("\"field\"", raw, StringComparison.Ordinal);

        var error = JsonSerializer.Deserialize<ApiErrorDto>(raw, JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("SERVICE_UNAVAILABLE", error.Error);
        Assert.Null(error.Field);
        Assert.Equal("Der Dienst ist vorübergehend nicht erreichbar.", error.Message);
    }

    [Fact]
    public async Task PostReading_ValidPlausibleReading_ForwardsToUpstreamAndReturns201()
    {
        var priorReadings = new[]
        {
            new ReadingDto(2, 1, 11820.1, "2026-06-30", "customer"),
        };
        var createdReading = new ReadingDto(7, 1, 12001.4, "2026-07-15", "customer");

        var handler = new StubHttpMessageHandler((req, _) =>
        {
            if (req.Method == HttpMethod.Get)
            {
                return Task.FromResult(JsonResponse(HttpStatusCode.OK, priorReadings));
            }

            if (req.Method == HttpMethod.Post)
            {
                Assert.Equal("/api/meters/1/readings", req.RequestUri?.PathAndQuery);
                return Task.FromResult(JsonResponse(HttpStatusCode.Created, createdReading));
            }

            throw new InvalidOperationException($"Unexpected method: {req.Method}");
        });

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/meters/1/readings",
            new CreateReadingRequest(12001.4, "2026-07-15"),
            JsonOptions);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal("/api/meters/1/readings/7", response.Headers.Location?.ToString());

        var created = await response.Content.ReadFromJsonAsync<ReadingDto>(JsonOptions);
        Assert.NotNull(created);
        Assert.Equal(7, created.Id);
        Assert.Equal(12001.4, created.Value);
        Assert.Equal(2, handler.Requests.Count);
        Assert.Equal(HttpMethod.Post, handler.Requests[1].Method);
    }

    [Fact]
    public async Task PostReading_SmallerThanLatest_Returns400PlausibilityErrorWithoutCallingUpstreamPost()
    {
        var priorReadings = new[]
        {
            new ReadingDto(2, 1, 11820.1, "2026-06-30", "customer"),
        };

        var handler = new StubHttpMessageHandler((req, _) =>
        {
            if (req.Method == HttpMethod.Get)
            {
                return Task.FromResult(JsonResponse(HttpStatusCode.OK, priorReadings));
            }

            throw new InvalidOperationException("Upstream POST must not be called when plausibility check fails.");
        });

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/meters/1/readings",
            new CreateReadingRequest(11000),
            JsonOptions);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("PLAUSIBILITY_ERROR", error.Error);
        Assert.Equal("value", error.Field);
        Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Get, handler.Requests[0].Method);
    }

    [Fact]
    public async Task PostReading_ExceedingMax_Returns400WithoutCallingUpstreamPost()
    {
        var handler = new StubHttpMessageHandler((_, _) =>
            throw new InvalidOperationException("Upstream should not be called when value exceeds max."));

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/meters/1/readings",
            new CreateReadingRequest(10_000_000),
            JsonOptions);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("PLAUSIBILITY_ERROR", error.Error);
        Assert.Equal("value", error.Field);
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task PostReading_Upstream503DuringPlausibilityCheck_Returns503WithoutCallingUpstreamPost()
    {
        var upstreamError = new ApiErrorDto("SERVICE_UNAVAILABLE", "Der Dienst ist vorübergehend nicht erreichbar.");
        var handler = new StubHttpMessageHandler((req, _) =>
        {
            if (req.Method == HttpMethod.Get)
            {
                return Task.FromResult(JsonResponse(HttpStatusCode.ServiceUnavailable, upstreamError));
            }

            throw new InvalidOperationException("Upstream POST must not be called when GET returns 503.");
        });

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/meters/3/readings",
            new CreateReadingRequest(900),
            JsonOptions);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("SERVICE_UNAVAILABLE", error.Error);
        Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Get, handler.Requests[0].Method);
    }

    [Fact]
    public async Task PostReading_InvalidJson_Returns400ApiError()
    {
        var handler = new StubHttpMessageHandler((_, _) =>
            throw new InvalidOperationException("Upstream should not be called for invalid JSON."));

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        using var content = new StringContent("{ invalid-json", Encoding.UTF8, "application/json");
        var response = await client.PostAsync("/api/meters/1/readings", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("INVALID_JSON", error.Error);
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task GetMeters_UpstreamTimeout_Returns504()
    {
        var handler = new StubHttpMessageHandler((_, _) =>
            throw new TaskCanceledException("Simulated upstream timeout"));

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/meters");

        Assert.Equal(HttpStatusCode.GatewayTimeout, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("UPSTREAM_TIMEOUT", error.Error);
    }

    [Fact]
    public async Task GetMeters_UpstreamMalformedJson_Returns502()
    {
        var handler = new StubHttpMessageHandler((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent("{not valid json", Encoding.UTF8, "application/json"),
        }));

        using var factory = CreateFactory(handler);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/meters");

        Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
        var error = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOptions);
        Assert.NotNull(error);
        Assert.Equal("UPSTREAM_INVALID_RESPONSE", error.Error);
    }

    private static WebApplicationFactory<Program> CreateFactory(StubHttpMessageHandler handler) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.AddHttpClient<UpstreamMeterApiClient>()
                    .ConfigurePrimaryHttpMessageHandler(() => handler);
            });
        });

    private static HttpResponseMessage JsonResponse<T>(HttpStatusCode statusCode, T body) =>
        new(statusCode)
        {
            Content = new StringContent(
                JsonSerializer.Serialize(body, JsonOptions),
                Encoding.UTF8,
                "application/json"),
        };

    private sealed class StubHttpMessageHandler(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> responder)
        : HttpMessageHandler
    {
        public List<(HttpMethod Method, Uri? RequestUri)> Requests { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            Requests.Add((request.Method, request.RequestUri));
            return responder(request, cancellationToken);
        }
    }
}
