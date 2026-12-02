using System.Text.Json;
using Microsoft.Extensions.Options;
using ZaehlerstandProxy.Models;
using ZaehlerstandProxy.Options;
using ZaehlerstandProxy.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<UpstreamApiOptions>(
    builder.Configuration.GetSection(UpstreamApiOptions.SectionName));
builder.Services.Configure<PlausibilityOptions>(
    builder.Configuration.GetSection(PlausibilityOptions.SectionName));
builder.Services.Configure<CorsOptions>(
    builder.Configuration.GetSection(CorsOptions.SectionName));

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});

var allowedOrigins = builder.Configuration
    .GetSection(CorsOptions.SectionName)
    .Get<CorsOptions>()?.AllowedOrigins ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy
            .WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddSingleton<ReadingPlausibilityValidator>();

builder.Services.AddHttpClient<UpstreamMeterApiClient>((serviceProvider, client) =>
{
    var upstreamOptions = serviceProvider.GetRequiredService<IOptions<UpstreamApiOptions>>().Value;
    var baseUrl = upstreamOptions.BaseUrl.EndsWith('/')
        ? upstreamOptions.BaseUrl
        : $"{upstreamOptions.BaseUrl}/";

    client.BaseAddress = new Uri(baseUrl, UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(upstreamOptions.TimeoutSeconds);
});

var app = builder.Build();

app.UseCors();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapGet("/api/meters", async (
    string? energyType,
    UpstreamMeterApiClient upstreamClient,
    CancellationToken cancellationToken) =>
{
    if (energyType is not null && energyType is not ("gas" or "strom"))
    {
        return Results.BadRequest(new ApiErrorDto(
            "VALIDATION_ERROR",
            "energyType",
            "energyType muss 'gas' oder 'strom' sein."));
    }

    var result = await upstreamClient.GetMetersAsync(energyType, cancellationToken);
    return result.IsSuccess
        ? Results.Ok(result.Data)
        : ToErrorResult(result);
});

app.MapGet("/api/meters/{meterId:int}/readings", async (
    int meterId,
    UpstreamMeterApiClient upstreamClient,
    CancellationToken cancellationToken) =>
{
    var result = await upstreamClient.GetReadingsAsync(meterId, cancellationToken);
    if (!result.IsSuccess)
    {
        return ToErrorResult(result);
    }

    var sorted = ReadingPlausibilityValidator.SortDescending(result.Data!);
    return Results.Ok(sorted);
});

app.MapPost("/api/meters/{meterId:int}/readings", async (
    int meterId,
    HttpRequest httpRequest,
    UpstreamMeterApiClient upstreamClient,
    ReadingPlausibilityValidator validator,
    CancellationToken cancellationToken) =>
{
    CreateReadingRequest? request;
    try
    {
        request = await httpRequest.ReadFromJsonAsync<CreateReadingRequest>(cancellationToken);
    }
    catch (Exception ex) when (ex is JsonException or NotSupportedException or InvalidOperationException)
    {
        return Results.BadRequest(new ApiErrorDto(
            "INVALID_JSON",
            "Ungültiger JSON-Request-Body."));
    }

    if (request is null)
    {
        return Results.BadRequest(new ApiErrorDto(
            "INVALID_JSON",
            "Ungültiger JSON-Request-Body."));
    }

    var inputValidation = validator.ValidateInput(request);
    if (!inputValidation.IsValid)
    {
        return Results.BadRequest(inputValidation.Error);
    }

    var existingReadingsResult = await upstreamClient.GetReadingsAsync(meterId, cancellationToken);
    if (!existingReadingsResult.IsSuccess)
    {
        return ToErrorResult(existingReadingsResult);
    }

    var plausibilityValidation = validator.ValidateAgainstHistory(
        request.Value!.Value,
        existingReadingsResult.Data!);
    if (!plausibilityValidation.IsValid)
    {
        return Results.BadRequest(plausibilityValidation.Error);
    }

    var createResult = await upstreamClient.CreateReadingAsync(
        meterId,
        new CreateReadingRequest(request.Value, request.ReadAt),
        cancellationToken);

    if (!createResult.IsSuccess)
    {
        return ToErrorResult(createResult);
    }

    var created = createResult.Data!;
    return Results.Created($"/api/meters/{meterId}/readings/{created.Id}", created);
});

app.Run();

static IResult ToErrorResult<T>(UpstreamResult<T> result) =>
    Results.Json(result.Error, statusCode: result.StatusCode);

public partial class Program;
