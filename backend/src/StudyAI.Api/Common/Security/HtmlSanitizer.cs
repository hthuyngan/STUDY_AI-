using System.Net;
using System.Text.RegularExpressions;

namespace StudyAI.Common.Security;

public static partial class HtmlSanitizer
{
    private static readonly HashSet<string> AllowedTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "h1", "h2", "h3", "h4", "p", "br", "strong", "b", "em", "i", "u", "s",
        "code", "pre", "blockquote", "ul", "ol", "li", "table", "thead", "tbody",
        "tr", "th", "td", "a", "img", "span", "div", "hr", "sub", "sup"
    };

    private static readonly HashSet<string> VoidTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "br", "hr", "img"
    };

    private static readonly HashSet<string> DangerousBlocks = new(StringComparer.OrdinalIgnoreCase)
    {
        "script", "style", "iframe", "object", "embed", "svg", "math", "form", "noscript"
    };

    public static string Sanitize(string? html)
    {
        if (string.IsNullOrWhiteSpace(html)) return string.Empty;

        var cleaned = html;
        // Remove dangerous block elements along with their inner content
        foreach (var tag in DangerousBlocks)
        {
            cleaned = Regex.Replace(
                cleaned,
                $@"<\s*{tag}\b[^>]*>[\s\S]*?<\s*/\s*{tag}\s*>",
                string.Empty,
                RegexOptions.IgnoreCase);
            cleaned = Regex.Replace(
                cleaned,
                $@"<\s*/?\s*{tag}\b[^>]*>",
                string.Empty,
                RegexOptions.IgnoreCase);
        }

        // Remove HTML comments
        cleaned = CommentRegex().Replace(cleaned, string.Empty);

        // Filter remaining tags against allowlist and sanitize attributes
        cleaned = TagRegex().Replace(cleaned, match =>
        {
            var isClosing = match.Groups[1].Value == "/";
            var tagName = match.Groups[2].Value.ToLowerInvariant();
            var rawAttrs = match.Groups[3].Value;

            if (!AllowedTags.Contains(tagName))
                return string.Empty;

            if (isClosing)
                return VoidTags.Contains(tagName) ? string.Empty : $"</{tagName}>";

            var safeAttrs = SanitizeAttributes(tagName, rawAttrs);
            if (VoidTags.Contains(tagName))
                return safeAttrs.Length > 0 ? $"<{tagName} {safeAttrs} />" : $"<{tagName} />";

            return safeAttrs.Length > 0 ? $"<{tagName} {safeAttrs}>" : $"<{tagName}>";
        });

        return cleaned.Trim();
    }

    private static string SanitizeAttributes(string tagName, string rawAttrs)
    {
        if (string.IsNullOrWhiteSpace(rawAttrs)) return string.Empty;

        var kept = new List<string>();
        foreach (Match attr in AttrRegex().Matches(rawAttrs))
        {
            var name = attr.Groups[1].Value.ToLowerInvariant();
            var value = attr.Groups[2].Success
                ? attr.Groups[2].Value
                : attr.Groups[3].Success
                    ? attr.Groups[3].Value
                    : attr.Groups[4].Value;

            if (name.StartsWith("on", StringComparison.OrdinalIgnoreCase) || name == "style" || name == "srcdoc")
                continue;

            if (tagName == "a" && name == "href")
            {
                var safeHref = SanitizeUrl(value, allowRelative: true);
                if (safeHref != null)
                {
                    kept.Add($"href=\"{WebUtility.HtmlEncode(safeHref)}\"");
                    kept.Add("target=\"_blank\"");
                    kept.Add("rel=\"noopener noreferrer\"");
                }
            }
            else if (tagName == "img" && name == "src")
            {
                var safeSrc = SanitizeUrl(value, allowRelative: true);
                if (safeSrc != null)
                    kept.Add($"src=\"{WebUtility.HtmlEncode(safeSrc)}\"");
            }
            else if (tagName == "img" && name == "alt")
            {
                kept.Add($"alt=\"{WebUtility.HtmlEncode(value)}\"");
            }
            else if ((tagName == "th" || tagName == "td") && (name == "colspan" || name == "rowspan"))
            {
                if (int.TryParse(value, out var span) && span >= 1 && span <= 20)
                    kept.Add($"{name}=\"{span}\"");
            }
            else if (name == "class")
            {
                var safeClasses = string.Join(" ", value.Split(' ', StringSplitOptions.RemoveEmptyEntries)
                    .Where(c => SafeClassRegex().IsMatch(c)));
                if (!string.IsNullOrWhiteSpace(safeClasses))
                    kept.Add($"class=\"{safeClasses}\"");
            }
        }

        return string.Join(" ", kept);
    }

    public static string? SanitizeUrl(string? raw, bool allowRelative)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var decoded = WebUtility.HtmlDecode(raw).Trim();
        if (allowRelative && decoded.StartsWith('/') && !decoded.StartsWith("//"))
            return decoded;
        if (Uri.TryCreate(decoded, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
        {
            return uri.AbsoluteUri;
        }
        return null;
    }

    [GeneratedRegex(@"<!--[\s\S]*?-->", RegexOptions.Compiled)]
    private static partial Regex CommentRegex();

    [GeneratedRegex(@"<\s*(/?)\s*([a-zA-Z0-9]+)\b([^>]*)>", RegexOptions.Compiled)]
    private static partial Regex TagRegex();

    [GeneratedRegex(@"([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:""([^""]*)""|'([^']*)'|([^\s""'=<>`]+))", RegexOptions.Compiled)]
    private static partial Regex AttrRegex();

    [GeneratedRegex(@"^[a-zA-Z0-9_-]{1,64}$", RegexOptions.Compiled)]
    private static partial Regex SafeClassRegex();
}
