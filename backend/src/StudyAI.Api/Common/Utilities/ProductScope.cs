namespace StudyAI.Common.Utilities;

using StudyAI.Common.Exceptions;

/// <summary>
/// Centralized scope enforcement for STUDY_AI:
/// Product scope is strictly Math Grade 12 only under Vietnam GDPT 2018.
/// No Math 10/11, Physics, Chemistry, English, or other subjects anywhere in the system.
/// </summary>
public static class ProductScope
{
    public const string Grade = "12";
    public const string SubjectCode = "MATH12";
    public const string SubjectId = "sub_math12";
    public const string SubjectName = "Toán 12";
    public const string CurriculumFramework = "GDPT 2018";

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

    public static bool IsSupportedSubjectId(string? subjectId)
    {
        if (string.IsNullOrWhiteSpace(subjectId))
            return true; // Unspecified subject defaults to supported sub_math12

        var trimmed = subjectId.Trim().ToLowerInvariant();
        if (trimmed is "sub_math12" or "math12" or "toan12" or "toan_12" or "sub_math")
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
