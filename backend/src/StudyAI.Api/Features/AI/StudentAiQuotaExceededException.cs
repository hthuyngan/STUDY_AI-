namespace StudyAI.Features.AI;

public sealed class StudentAiQuotaExceededException()
    : InvalidOperationException("Bạn đã dùng hết lượt AI hôm nay. Hãy xem gói học tập để biết hạn mức.") { }
