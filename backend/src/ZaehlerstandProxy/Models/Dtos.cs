using System.Text.Json.Serialization;

namespace ZaehlerstandProxy.Models;

/// <summary>
/// Represents a utility meter returned by the upstream API.
/// </summary>
public sealed record MeterDto(
    int Id,
    string MeterNumber,
    string EnergyType,
    string Unit,
    string Address,
    string Label);

/// <summary>
/// Represents a single meter reading entry.
/// </summary>
public sealed record ReadingDto(
    int Id,
    int MeterId,
    double Value,
    string ReadAt,
    string Source);

/// <summary>
/// Request payload for submitting a new meter reading.
/// </summary>
public sealed record CreateReadingRequest(
    double? Value,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    string? ReadAt = null);

/// <summary>
/// Standard API error payload matching mock-api/openapi.yaml.
/// </summary>
public sealed record ApiErrorDto
{
    [JsonConstructor]
    public ApiErrorDto(string error, string? field, string message)
    {
        Error = error;
        Field = field;
        Message = message;
    }

    public ApiErrorDto(string error, string message)
        : this(error, null, message)
    {
    }

    public string Error { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Field { get; init; }

    public string Message { get; init; }
}
