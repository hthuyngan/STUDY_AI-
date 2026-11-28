namespace StudyAI.Common.Utilities;

using StudyAI.Common.Exceptions;

/// <summary>
/// Centralized scope enforcement for STUDY_AI:
/// Product scope is strictly Math Grade 12 only under Vietnam GDPT 2018.
/// No Math 10/11, Physics, Chemistry, English, or other subjects anywhere in the system.
///
/// Scope Policy:
/// - Explicit non-12 grade (e.g., "10", "11") or non-Math12 subject (e.g., "sub_math10", "sub_phys12") MUST be rejected (fail-closed validation).
/// - Endpoint requests that omit scope (null, empty, or whitespace) may resolve to the product's single default Math 12 (Grade = "12", SubjectId = "sub_math12").
/// </summary>
public static class ProductScope
{
    public const string Grade = "12";
    public const string SubjectCode = "MATH12";
    public const string SubjectId = "sub_math12";
    public const string SubjectName = "Toán 12";
    public const string CurriculumFramework = "GDPT 2018";

    /// <summary>
    /// Checks whether the provided grade is supported.
    /// Note: Null or blank values represent omitted scope and are treated as supported (defaulting to Grade 12).
    /// Any explicitly provided non-12 grade (e.g., "10", "11") returns false.
    /// </summary>
    public static bool IsSupportedGrade(string? grade)
    {
        if (string.IsNullOrWhiteSpace(grade))
            return true; // Unspecified grade defaults to supported Grade 12

        var trimmed = grade.Trim().ToLowerInvariant();
        if (trimmed == "12" || trimmed == "lớp 12" || trimmed == "grade 12" || trimmed == "toán 12" || trimmed == "toan 12")
            return true;

        // Any explicitly non-12 grade is rejected (10, 11, etc.)
        return false;
    }

    /// <summary>
    /// Checks whether the provided subject ID or code is supported.
    /// Note: Null or blank values represent omitted scope and are treated as supported (defaulting to sub_math12).
    /// Any explicitly provided non-Math12 subject returns false.
    /// </summary>
    public static bool IsSupportedSubjectId(string? subjectId)
    {
        if (string.IsNullOrWhiteSpace(subjectId))
            return true; // Unspecified subject defaults to supported sub_math12

        var trimmed = subjectId.Trim().ToLowerInvariant();
        if (trimmed is "sub_math12" or "math12" or "toan12" or "toan_12" or "sub_math" or "math")
            return true;

        // Explicitly rejected non-Math12 subjects
        if (trimmed.Contains("10") || trimmed.Contains("11") ||
            trimmed.Contains("phys") || trimmed.Contains("chem") ||
            trimmed.Contains("bio") || trimmed.Contains("eng") ||
            trimmed.Contains("lit") || trimmed.Contains("hist") ||
            trimmed.Contains("geo") || trimmed.Contains("civic"))
        {
            return false;
        }

        return false;
    }

    /// <summary>
    /// Resolves the effective Grade under ProductScope policy:
    /// - If omitted (null or blank), defaults to Grade 12 ("12").
    /// - If provided and valid Grade 12, returns "12".
    /// - If provided and non-12, throws ValidationException.
    /// </summary>
    public static string ResolveGrade(string? grade = null)
    {
        if (string.IsNullOrWhiteSpace(grade))
            return Grade;

        if (!IsSupportedGrade(grade))
        {
            throw new ValidationException(
                "Grade",
                "Hệ thống chỉ hỗ trợ phạm vi môn Toán lớp 12 theo chương trình GDPT 2018.");
        }

        return Grade;
    }

    /// <summary>
    /// Resolves the effective SubjectId under ProductScope policy:
    /// - If omitted (null or blank), defaults to canonical Math 12 ("sub_math12").
    /// - If provided and valid Math 12 identifier, returns "sub_math12".
    /// - If provided and non-Math12, throws ValidationException.
    /// </summary>
    public static string ResolveSubjectId(string? subjectId = null)
    {
        if (string.IsNullOrWhiteSpace(subjectId))
            return SubjectId;

        if (!IsSupportedSubjectId(subjectId))
        {
            throw new ValidationException(
                "SubjectId",
                "Hệ thống chỉ hỗ trợ phạm vi môn Toán lớp 12 (sub_math12) theo chương trình GDPT 2018.");
        }

        return SubjectId;
    }

    /// <summary>
    /// Enforces Math 12 GDPT 2018 scope strictly:
    /// - Throws ValidationException if an explicit non-12 Grade or non-Math12 SubjectId is provided.
    /// - Omitted (null or blank) values are permitted and default to ProductScope.
    /// </summary>
    public static void EnforceScope(string? subjectId = null, string? grade = null)
    {
        if (!IsSupportedGrade(grade))
        {
            throw new ValidationException(
                "Grade",
                "Hệ thống chỉ hỗ trợ phạm vi môn Toán lớp 12 theo chương trình GDPT 2018.");
        }

        if (!IsSupportedSubjectId(subjectId))
        {
            throw new ValidationException(
                "SubjectId",
                "Hệ thống chỉ hỗ trợ phạm vi môn Toán lớp 12 (sub_math12) theo chương trình GDPT 2018.");
        }
    }
}
