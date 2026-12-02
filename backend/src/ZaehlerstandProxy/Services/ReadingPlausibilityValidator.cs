using System.Globalization;
using Microsoft.Extensions.Options;
using ZaehlerstandProxy.Models;
using ZaehlerstandProxy.Options;

namespace ZaehlerstandProxy.Services;

/// <summary>
/// Result of validating a meter reading request.
/// </summary>
public sealed record PlausibilityValidationResult(bool IsValid, ApiErrorDto? Error)
{
    public static PlausibilityValidationResult Valid() => new(true, null);

    public static PlausibilityValidationResult Invalid(string error, string field, string message) =>
        new(false, new ApiErrorDto(error, field, message));
}

/// <summary>
/// Pure validator for meter reading input and plausibility against prior readings.
/// </summary>
public sealed class ReadingPlausibilityValidator(IOptions<PlausibilityOptions> options)
{
    private readonly PlausibilityOptions _options = options.Value;

    /// <summary>
    /// Validates the submitted reading value bounds and optional ISO date format before upstream calls.
    /// </summary>
    public PlausibilityValidationResult ValidateInput(CreateReadingRequest request)
    {
        if (!request.Value.HasValue || !double.IsFinite(request.Value.Value))
        {
            return PlausibilityValidationResult.Invalid(
                "VALIDATION_ERROR",
                "value",
                "Bitte gib einen gültigen Zählerstand an.");
        }

        var value = request.Value.Value;

        if (value < 0)
        {
            return PlausibilityValidationResult.Invalid(
                "VALIDATION_ERROR",
                "value",
                "Der Zählerstand darf nicht negativ sein.");
        }

        if (value > _options.MaxReadingValue)
        {
            return PlausibilityValidationResult.Invalid(
                "PLAUSIBILITY_ERROR",
                "value",
                string.Create(
                    CultureInfo.InvariantCulture,
                    $"Der Zählerstand darf maximal {_options.MaxReadingValue} betragen."));
        }

        if (request.ReadAt is not null &&
            !DateOnly.TryParseExact(request.ReadAt, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
        {
            return PlausibilityValidationResult.Invalid(
                "VALIDATION_ERROR",
                "readAt",
                "Das Ablesedatum muss im Format YYYY-MM-DD vorliegen.");
        }

        return PlausibilityValidationResult.Valid();
    }

    /// <summary>
    /// Checks plausibility of a validated reading value against existing readings for the meter.
    /// </summary>
    public PlausibilityValidationResult ValidateAgainstHistory(double value, IEnumerable<ReadingDto> priorReadings)
    {
        var sorted = SortDescending(priorReadings);
        if (sorted.Count == 0)
        {
            return PlausibilityValidationResult.Valid();
        }

        var latest = sorted[0];
        if (value < latest.Value)
        {
            return PlausibilityValidationResult.Invalid(
                "PLAUSIBILITY_ERROR",
                "value",
                string.Create(
                    CultureInfo.InvariantCulture,
                    $"Der neue Zählerstand ({value}) darf nicht kleiner als der letzte Stand ({latest.Value}) sein."));
        }

        return PlausibilityValidationResult.Valid();
    }

    /// <summary>
    /// Validates both input constraints and plausibility against prior readings.
    /// </summary>
    public PlausibilityValidationResult Validate(CreateReadingRequest request, IEnumerable<ReadingDto> priorReadings)
    {
        var inputResult = ValidateInput(request);
        if (!inputResult.IsValid)
        {
            return inputResult;
        }

        return ValidateAgainstHistory(request.Value!.Value, priorReadings);
    }

    /// <summary>
    /// Sorts readings newest-first by <c>readAt</c> descending, then <c>id</c> descending.
    /// </summary>
    public static IReadOnlyList<ReadingDto> SortDescending(IEnumerable<ReadingDto> readings) =>
        readings
            .OrderByDescending(static r => r.ReadAt, StringComparer.Ordinal)
            .ThenByDescending(static r => r.Id)
            .ToList();
}
