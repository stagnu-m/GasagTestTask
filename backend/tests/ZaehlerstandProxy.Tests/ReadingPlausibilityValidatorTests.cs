using Microsoft.Extensions.Options;
using Xunit;
using ZaehlerstandProxy.Models;
using ZaehlerstandProxy.Options;
using ZaehlerstandProxy.Services;

namespace ZaehlerstandProxy.Tests;

public sealed class ReadingPlausibilityValidatorTests
{
    private readonly ReadingPlausibilityValidator _validator = new(
        Microsoft.Extensions.Options.Options.Create(new PlausibilityOptions { MaxReadingValue = 9_999_999 }));

    [Fact]
    public void Validate_HigherReadingThanLatest_IsValid()
    {
        var prior = new[]
        {
            new ReadingDto(1, 1, 10234.5, "2025-12-31", "customer"),
            new ReadingDto(2, 1, 11820.1, "2026-06-30", "customer"),
        };

        var result = _validator.Validate(new CreateReadingRequest(11820.2, "2026-07-15"), prior);

        Assert.True(result.IsValid);
        Assert.Null(result.Error);
    }

    [Fact]
    public void Validate_EqualReadingToLatest_IsValid()
    {
        var prior = new[]
        {
            new ReadingDto(2, 1, 11820.1, "2026-06-30", "customer"),
        };

        var result = _validator.Validate(new CreateReadingRequest(11820.1), prior);

        Assert.True(result.IsValid);
        Assert.Null(result.Error);
    }

    [Fact]
    public void Validate_SmallerReadingThanLatest_ReturnsPlausibilityError()
    {
        var prior = new[]
        {
            new ReadingDto(2, 1, 11820.1, "2026-06-30", "customer"),
        };

        var result = _validator.Validate(new CreateReadingRequest(11820.0), prior);

        Assert.False(result.IsValid);
        Assert.NotNull(result.Error);
        Assert.Equal("PLAUSIBILITY_ERROR", result.Error.Error);
        Assert.Equal("value", result.Error.Field);
    }

    [Fact]
    public void Validate_NegativeReading_ReturnsValidationError()
    {
        var result = _validator.Validate(new CreateReadingRequest(-0.1), []);

        Assert.False(result.IsValid);
        Assert.NotNull(result.Error);
        Assert.Equal("VALIDATION_ERROR", result.Error.Error);
        Assert.Equal("value", result.Error.Field);
    }

    [Fact]
    public void Validate_AboveMaxReading_ReturnsPlausibilityError()
    {
        var result = _validator.Validate(new CreateReadingRequest(10_000_000), []);

        Assert.False(result.IsValid);
        Assert.NotNull(result.Error);
        Assert.Equal("PLAUSIBILITY_ERROR", result.Error.Error);
        Assert.Equal("value", result.Error.Field);
    }

    [Theory]
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    [InlineData(double.NegativeInfinity)]
    public void Validate_NonFiniteValue_ReturnsValidationError(double value)
    {
        var result = _validator.Validate(new CreateReadingRequest(value), []);

        Assert.False(result.IsValid);
        Assert.NotNull(result.Error);
        Assert.Equal("VALIDATION_ERROR", result.Error.Error);
        Assert.Equal("value", result.Error.Field);
    }

    [Fact]
    public void Validate_NoPriorReadings_IsValid()
    {
        var result = _validator.Validate(new CreateReadingRequest(0), []);

        Assert.True(result.IsValid);
        Assert.Null(result.Error);
    }

    [Theory]
    [InlineData("")]
    [InlineData("2026-7-1")]
    [InlineData("01.07.2026")]
    [InlineData("2026-02-30")]
    [InlineData("not-a-date")]
    public void Validate_InvalidReadAt_ReturnsValidationError(string readAt)
    {
        var result = _validator.Validate(new CreateReadingRequest(100, readAt), []);

        Assert.False(result.IsValid);
        Assert.NotNull(result.Error);
        Assert.Equal("VALIDATION_ERROR", result.Error.Error);
        Assert.Equal("readAt", result.Error.Field);
    }

    [Fact]
    public void Validate_UnsortedPriorReadings_UsesLatestByReadAtThenIdDescending()
    {
        // Unsorted input: id 10 on 2026-06-30 is newer than id 9 on same date and id 20 on older date.
        var unsortedPrior = new[]
        {
            new ReadingDto(20, 1, 9000, "2025-12-31", "customer"),
            new ReadingDto(9, 1, 11000, "2026-06-30", "estimated"),
            new ReadingDto(10, 1, 12000, "2026-06-30", "customer"),
            new ReadingDto(3, 1, 8000, "2025-06-30", "customer"),
        };

        var rejected = _validator.Validate(new CreateReadingRequest(11500), unsortedPrior);
        Assert.False(rejected.IsValid);
        Assert.Equal("PLAUSIBILITY_ERROR", rejected.Error?.Error);

        var accepted = _validator.Validate(new CreateReadingRequest(12000), unsortedPrior);
        Assert.True(accepted.IsValid);

        var sorted = ReadingPlausibilityValidator.SortDescending(unsortedPrior);
        Assert.Equal([10, 9, 20, 3], sorted.Select(r => r.Id));
    }
}
