namespace ZaehlerstandProxy.Options;

/// <summary>
/// Configuration for connecting to the upstream meter API.
/// </summary>
public sealed class UpstreamApiOptions
{
    public const string SectionName = "UpstreamApi";

    public string BaseUrl { get; set; } = "http://localhost:3001/api/";

    public int TimeoutSeconds { get; set; } = 10;
}

/// <summary>
/// Configuration for meter reading plausibility validation.
/// </summary>
public sealed class PlausibilityOptions
{
    public const string SectionName = "Plausibility";

    public double MaxReadingValue { get; set; } = 9_999_999;
}

/// <summary>
/// Configuration for allowed CORS origins.
/// </summary>
public sealed class CorsOptions
{
    public const string SectionName = "Cors";

    public string[] AllowedOrigins { get; set; } = ["http://localhost:5173"];
}
