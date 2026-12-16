using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace StudyAI.Models;

[Table("teacher_courses")]
public class TeacherCourse
{
    [Key]
    [MaxLength(64)]
    public string Id { get; set; } = string.Empty;

    [Required]
    [MaxLength(64)]
    public string TeacherId { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Subject { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Grade { get; set; } = string.Empty;

    [Column(TypeName = "decimal(18,0)")]
    public decimal PriceVnd { get; set; }

    [MaxLength(2000)]
    public string? LearningObjectives { get; set; }

    public int? MaxStudents { get; set; }

    public DateTimeOffset? StartDate { get; set; }

    public DateTimeOffset? EndDate { get; set; }

    public string? ScheduleJson { get; set; }

    [MaxLength(2048)]
    public string? OnlineCourseUrl { get; set; }

    [MaxLength(64)]
    public string? LegacyClassroomId { get; set; }

    [MaxLength(64)]
    public string? ClassroomId { get; set; }

    /// <summary>draft | pending | approved | rejected</summary>
    [Required]
    [MaxLength(32)]
    public string Status { get; set; } = "draft";

    [MaxLength(1000)]
    public string? RejectionReason { get; set; }

    public DateTime? SubmittedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }

    [MaxLength(64)]
    public string? ReviewedBy { get; set; }

    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [Timestamp]
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
}
