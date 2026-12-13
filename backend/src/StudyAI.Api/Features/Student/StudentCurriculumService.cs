using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace StudyAI.Features.Student;

public class StudentCurriculumService : ILearnerCurriculumService
{
    private readonly IApplicationDbContext _db;
    private readonly IAuditWriter _auditWriter;
    private readonly IMemoryCache? _cache;
    private readonly ILogger<LearnerCurriculumService>? _logger;

    public StudentCurriculumService(
        IApplicationDbContext db,
        IAuditWriter auditWriter,
        IMemoryCache? cache = null,
        ILogger<LearnerCurriculumService>? logger = null)
    {
        _db = db;
        _auditWriter = auditWriter;
        _cache = cache;
        _logger = logger;
    }

    private static JsonArray SafeJsonArray(string? val)
    {
        if (string.IsNullOrEmpty(val)) return new JsonArray();
        try { return JsonNode.Parse(val) as JsonArray ?? new JsonArray(); } catch { return new JsonArray(); }
    }

    private static List<string> SafeDeserializeStringList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    private static int ParseOptionIndex(string answer, int optionCount)
    {
        if (answer.Length == 1 && char.ToUpperInvariant(answer[0]) is >= 'A' and <= 'Z')
        {
            var index = char.ToUpperInvariant(answer[0]) - 'A';
            return index < optionCount ? index : -1;
        }
        return -1;
    }

    private static List<string> ShuffleOptions(List<string> options)
    {
        for (var i = options.Count - 1; i > 0; i--)
        {
            var j = Random.Shared.Next(i + 1);
            (options[i], options[j]) = (options[j], options[i]);
        }
        return options;
    }

    public async Task<List<LearnerSubjectDto>> GetSubjectsAsync(string? grade = null, string? search = null, CancellationToken ct = default)
    {
        if (!ProductScope.IsSupportedGrade(grade))
        {
            return new List<LearnerSubjectDto>();
        }

        var query = _db.ContentSubjects
            .Where(s => s.IsActive && s.Grade == ProductScope.Grade && (s.Code == "MATH12" || s.Id == "sub_math12"))
            .Include(s => s.Chapters)
                .ThenInclude(c => c.Lessons)
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(s => s.Name.ToLower().Contains(term) || s.Code.ToLower().Contains(term));
        }

        var subjects = await query
            .OrderBy(s => s.OrderIndex)
            .ThenBy(s => s.Code)
            .ToListAsync(ct);

        return subjects.Select(s =>
        {
            var activeChapters = s.Chapters.Where(c => c.IsActive).ToList();
            var publishedLessonCount = activeChapters
                .SelectMany(c => c.Lessons)
                .Count(l => l.Status == "published");

            return new LearnerSubjectDto
            {
                Id = s.Id,
                Name = s.Name,
                Code = s.Code,
                Grade = s.Grade,
                Description = s.Description ?? string.Empty,
                OrderIndex = s.OrderIndex,
                ChapterCount = activeChapters.Count,
                LessonCount = publishedLessonCount
            };
        }).ToList();
    }

    public async Task<LearnerSubjectWithChaptersDto> GetSubjectDetailAsync(string subjectId, CancellationToken ct = default)
    {
        if (!ProductScope.IsSupportedSubjectId(subjectId))
            throw new NotFoundException($"Môn học '{subjectId}' nằm ngoài phạm vi hỗ trợ (hệ thống chỉ hỗ trợ môn Toán lớp 12 GDPT 2018).");

        var canonicalSubjectId = ProductScope.ResolveSubjectId(subjectId);
        var subjectLower = subjectId.ToLower();
        var subject = await _db.ContentSubjects
            .AsNoTracking()
            .Where(s => (s.Id == canonicalSubjectId || s.Id == subjectId || s.Code == subjectId || s.Code.ToLower() == subjectLower) && s.IsActive)
            .Select(s => new
            {
                s.Id,
                s.Name,
                s.Code,
                s.Grade,
                Description = s.Description ?? string.Empty,
                s.OrderIndex,
                Chapters = s.Chapters
                    .Where(c => c.IsActive)
                    .OrderBy(c => c.OrderIndex)
                    .Select(c => new
                    {
                        c.Id,
                        c.SubjectId,
                        c.Title,
                        Description = c.Description ?? string.Empty,
                        c.OrderIndex,
                        c.Status,
                        c.SourceName,
                        c.SourceUrl,
                        Topics = c.Topics
                            .Where(t => t.IsActive)
                            .OrderBy(t => t.OrderIndex)
                            .Select(t => new
                            {
                                t.Id,
                                t.ChapterId,
                                t.Title,
                                Description = t.Description ?? string.Empty,
                                t.OrderIndex
                            })
                            .ToList(),
                        Lessons = c.Lessons
                            .Where(l => l.Status == "published")
                            .OrderBy(l => l.OrderIndex)
                            .Select(l => new LearnerLessonSummaryDto
                            {
                                Id = l.Id,
                                TopicId = l.TopicId,
                                TopicTitle = l.Topic != null ? l.Topic.Title : null,
                                Title = l.Title,
                                Slug = l.Slug,
                                OrderIndex = l.OrderIndex,
                                Status = l.Status,
                                ContentType = "video",
                                HasVideo = l.Videos.Any(v => v.IsPublished),
                                VideoProvider = l.Videos.Where(v => v.IsPublished && v.EmbedAllowed).Select(v => v.Provider).FirstOrDefault()
                                    ?? (l.Videos.Any() ? "youtube" : null),
                                YouTubeVideoId = l.Videos.Where(v => v.IsPublished && v.EmbedAllowed).Select(v => v.YouTubeVideoId).FirstOrDefault()
                            })
                            .ToList()
                    })
                    .ToList()
            })
            .FirstOrDefaultAsync(ct);

        if (subject == null)
            throw new NotFoundException($"Môn học '{subjectId}' không tồn tại hoặc đã ngừng kích hoạt.");

        var activeChapters = subject.Chapters
            .Select(c => new LearnerChapterDto
            {
                Id = c.Id,
                SubjectId = c.SubjectId,
                Title = c.Title,
                Description = c.Description,
                OrderIndex = c.OrderIndex,
                Status = c.Status,
                SourceName = c.SourceName,
                SourceUrl = c.SourceUrl,
                Topics = c.Topics.Select(t => new LearnerTopicDto
                {
                    Id = t.Id,
                    ChapterId = t.ChapterId,
                    Title = t.Title,
                    Description = t.Description,
                    OrderIndex = t.OrderIndex,
                    Lessons = c.Lessons.Where(l => l.TopicId == t.Id).ToList()
                }).ToList(),
                Lessons = c.Lessons
            })
            .ToList();

        var totalPublishedLessons = activeChapters.Sum(c => c.Lessons.Count);

        return new LearnerSubjectWithChaptersDto
        {
            Id = subject.Id,
            Name = subject.Name,
            Code = subject.Code,
            Grade = subject.Grade,
            Description = subject.Description,
            OrderIndex = subject.OrderIndex,
            ChapterCount = activeChapters.Count,
            LessonCount = totalPublishedLessons,
            Chapters = activeChapters
        };
    }

    public async Task<List<LearnerChapterDto>> GetSubjectChaptersAsync(string subjectId, CancellationToken ct = default)
    {
        if (!ProductScope.IsSupportedSubjectId(subjectId))
            throw new NotFoundException($"Môn học '{subjectId}' nằm ngoài phạm vi hỗ trợ (hệ thống chỉ hỗ trợ môn Toán lớp 12 GDPT 2018).");

        var subject = await _db.ContentSubjects
            .AsNoTracking()
            .FirstOrDefaultAsync(s => (s.Id == subjectId || s.Code == subjectId || s.Code.ToLower() == subjectId.ToLower()) && s.IsActive, ct);

        if (subject == null)
            throw new NotFoundException($"Môn học '{subjectId}' không tồn tại hoặc đã ngừng kích hoạt.");

        var chapters = await _db.ContentChapters
            .Where(c => c.SubjectId == subject.Id && c.IsActive)
            .Include(c => c.Topics)
            .Include(c => c.Lessons.Where(l => l.Status == "published"))
                .ThenInclude(l => l.Topic)
            .Include(c => c.Lessons.Where(l => l.Status == "published"))
                .ThenInclude(l => l.Videos)
            .AsNoTracking()
            .OrderBy(c => c.OrderIndex)
            .ToListAsync(ct);

        return chapters.Select(c =>
        {
            var publishedLessons = c.Lessons
                .OrderBy(l => l.OrderIndex)
                .Select(l =>
                {
                    var primaryVideo = l.Videos.FirstOrDefault(v => v.IsPublished && v.EmbedAllowed);
                    return new LearnerLessonSummaryDto
                    {
                        Id = l.Id,
                        TopicId = l.TopicId,
                        TopicTitle = l.Topic?.Title,
                        Title = l.Title,
                        Slug = l.Slug,
                        OrderIndex = l.OrderIndex,
                        Status = l.Status,
                        ContentType = "video",
                        HasVideo = l.Videos.Any(v => v.IsPublished),
                        VideoProvider = primaryVideo?.Provider ?? (l.Videos.Any() ? "youtube" : null),
                        YouTubeVideoId = primaryVideo?.YouTubeVideoId
                    };
                })
                .ToList();

            var activeTopics = c.Topics
                .Where(t => t.IsActive)
                .OrderBy(t => t.OrderIndex)
                .Select(t => new LearnerTopicDto
                {
                    Id = t.Id,
                    ChapterId = t.ChapterId,
                    Title = t.Title,
                    Description = t.Description ?? string.Empty,
                    OrderIndex = t.OrderIndex,
                    Lessons = publishedLessons.Where(l => l.TopicId == t.Id).ToList()
                })
                .ToList();

            return new LearnerChapterDto
            {
                Id = c.Id,
                SubjectId = c.SubjectId,
                Title = c.Title,
                Description = c.Description ?? string.Empty,
                OrderIndex = c.OrderIndex,
                Status = c.Status,
                SourceName = c.SourceName,
                SourceUrl = c.SourceUrl,
                Topics = activeTopics,
                Lessons = publishedLessons
            };
        }).ToList();
    }

    private static bool IsChapterVisibleToLearner(ContentChapter? chapter)
    {
        if (chapter == null || !chapter.IsActive) return false;
        if (!string.IsNullOrWhiteSpace(chapter.CurriculumEditionId))
        {
            return chapter.Status == "published"
                && chapter.CurriculumEdition?.Status == "published"
                && chapter.CurriculumEdition.Curriculum?.Status == "published"
                && chapter.CurriculumEdition.Curriculum.GradeLevel?.Status != "archived"
                && chapter.CurriculumEdition.Curriculum.Subject?.Status != "archived";
        }
        return chapter.Subject is { IsActive: true };
    }

    internal static bool IsLessonVisibleToLearner(ContentLesson? lesson)
        => lesson != null && lesson.Status == "published" && IsChapterVisibleToLearner(lesson.Chapter);

    public async Task<List<object>> GetPublishedEditionsAsync(string? gradeLevelId = null, string? subjectId = null, CancellationToken ct = default)
    {
        var query = _db.CurriculumEditions.AsNoTracking()
            .Include(e => e.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(e => e.Curriculum).ThenInclude(c => c!.Subject)
            .Include(e => e.TextbookSeries)
            .Where(e =>
                e.Status == "published" &&
                e.Curriculum != null &&
                e.Curriculum.Status == "published" &&
                e.Curriculum.GradeLevel != null &&
                e.Curriculum.GradeLevel.Status != "archived" &&
                e.Curriculum.Subject != null &&
                e.Curriculum.Subject.Status != "archived");

        if (!string.IsNullOrWhiteSpace(gradeLevelId))
            query = query.Where(e => e.Curriculum!.GradeLevelId == gradeLevelId);
        if (!string.IsNullOrWhiteSpace(subjectId))
            query = query.Where(e => e.Curriculum!.SubjectId == subjectId);

        var editions = await query
            .OrderBy(e => e.Curriculum!.GradeLevel!.OrderIndex)
            .ThenBy(e => e.Curriculum!.Subject!.Name)
            .ThenBy(e => e.EditionName)
            .ToListAsync(ct);

        var editionIds = editions.Select(e => e.Id).ToList();
        var chapterCounts = await _db.ContentChapters.AsNoTracking()
            .Where(c => c.CurriculumEditionId != null && editionIds.Contains(c.CurriculumEditionId) && c.Status == "published" && c.IsActive)
            .Select(c => new
            {
                c.CurriculumEditionId,
                LessonCount = c.Lessons.Count(l => l.Status == "published")
            })
            .ToListAsync(ct);

        var countByEdition = chapterCounts
            .GroupBy(x => x.CurriculumEditionId!)
            .ToDictionary(g => g.Key, g => (Chapters: g.Count(), Lessons: g.Sum(x => x.LessonCount)));

        return editions.Select(e =>
        {
            countByEdition.TryGetValue(e.Id, out var counts);
            return (object)new
            {
                id = e.Id,
                code = e.Code,
                editionName = e.EditionName,
                version = e.Version,
                volume = e.Volume,
                publicationYear = e.PublicationYear,
                curriculumId = e.CurriculumId,
                curriculumName = e.Curriculum?.Name ?? "",
                framework = e.Curriculum?.Framework ?? "",
                gradeLevelId = e.Curriculum?.GradeLevelId ?? "",
                gradeName = e.Curriculum?.GradeLevel?.Name ?? "",
                catalogSubjectId = e.Curriculum?.SubjectId ?? "",
                subjectCode = e.Curriculum?.Subject?.Code ?? "",
                subjectName = e.Curriculum?.Subject?.Name ?? "",
                textbookSeriesId = e.TextbookSeriesId,
                textbookSeriesName = e.TextbookSeries?.Name,
                publishedChapterCount = counts.Chapters,
                publishedLessonCount = counts.Lessons,
            };
        }).ToList();
    }

    public async Task<LearnerChapterDto> GetChapterDetailAsync(string chapterId, CancellationToken ct = default)
    {
        var chapter = await _db.ContentChapters
            .Include(c => c.Subject)
            .Include(c => c.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(c => c.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(c => c.Topics)
            .Include(c => c.Lessons.Where(l => l.Status == "published"))
                .ThenInclude(l => l.Topic)
            .Include(c => c.Lessons.Where(l => l.Status == "published"))
                .ThenInclude(l => l.Videos)
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == chapterId && c.IsActive, ct);

        if (!IsChapterVisibleToLearner(chapter))
            throw new NotFoundException($"Chương '{chapterId}' không tồn tại hoặc đã ngừng kích hoạt.");

        var publishedLessons = chapter.Lessons
            .OrderBy(l => l.OrderIndex)
            .Select(l =>
            {
                var primaryVideo = l.Videos.FirstOrDefault(v => v.IsPublished && v.EmbedAllowed);
                return new LearnerLessonSummaryDto
                {
                    Id = l.Id,
                    TopicId = l.TopicId,
                    TopicTitle = l.Topic?.Title,
                    Title = l.Title,
                    Slug = l.Slug,
                    OrderIndex = l.OrderIndex,
                    Status = l.Status,
                    ContentType = "video",
                    HasVideo = l.Videos.Any(v => v.IsPublished),
                    VideoProvider = primaryVideo?.Provider ?? (l.Videos.Any() ? "youtube" : null),
                    YouTubeVideoId = primaryVideo?.YouTubeVideoId
                };
            })
            .ToList();

        var activeTopics = chapter.Topics
            .Where(t => t.IsActive)
            .OrderBy(t => t.OrderIndex)
            .Select(t => new LearnerTopicDto
            {
                Id = t.Id,
                ChapterId = t.ChapterId,
                Title = t.Title,
                Description = t.Description ?? string.Empty,
                OrderIndex = t.OrderIndex,
                Lessons = publishedLessons.Where(l => l.TopicId == t.Id).ToList()
            })
            .ToList();

        return new LearnerChapterDto
        {
            Id = chapter.Id,
            SubjectId = chapter.SubjectId,
            Title = chapter.Title,
            Description = chapter.Description ?? string.Empty,
            OrderIndex = chapter.OrderIndex,
            Status = chapter.Status,
            SourceName = chapter.SourceName,
            SourceUrl = chapter.SourceUrl,
            Topics = activeTopics,
            Lessons = publishedLessons
        };
    }

    public async Task<List<LearnerChapterDto>> GetEditionChaptersAsync(string editionId, CancellationToken ct = default)
    {
        var edition = await _db.CurriculumEditions.AsNoTracking()
            .Include(e => e.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(e => e.Curriculum).ThenInclude(c => c!.Subject)
            .FirstOrDefaultAsync(e =>
                e.Id == editionId &&
                e.Status == "published" &&
                e.Curriculum != null &&
                e.Curriculum.Status == "published" &&
                e.Curriculum.GradeLevel != null &&
                e.Curriculum.GradeLevel.Status != "archived" &&
                e.Curriculum.Subject != null &&
                e.Curriculum.Subject.Status != "archived", ct)
            ?? throw new NotFoundException("Phiên bản giáo trình không tồn tại hoặc chưa xuất bản.");
        var chapters = await _db.ContentChapters.AsNoTracking()
            .Where(c => c.CurriculumEditionId == editionId && c.Status == "published" && c.IsActive)
            .Include(c => c.Topics)
            .Include(c => c.Lessons.Where(l => l.Status == "published")).ThenInclude(l => l.Topic)
            .Include(c => c.Lessons.Where(l => l.Status == "published")).ThenInclude(l => l.Videos)
            .OrderBy(c => c.OrderIndex).ThenBy(c => c.Id).ToListAsync(ct);
        return chapters.Select(c => new LearnerChapterDto
        {
            Id = c.Id,
            SubjectId = edition.Curriculum!.SubjectId,
            GradeLevelId = edition.Curriculum.GradeLevelId,
            CatalogSubjectId = edition.Curriculum.SubjectId,
            CurriculumId = edition.CurriculumId,
            CurriculumEditionId = edition.Id,
            Title = c.Title,
            Description = c.Description ?? "",
            OrderIndex = c.OrderIndex,
            Status = c.Status,
            SourceName = c.SourceName,
            SourceUrl = c.SourceUrl,
            Lessons = c.Lessons.OrderBy(l => l.OrderIndex).Select(l => { var v = l.Videos.FirstOrDefault(x => x.IsPublished && x.EmbedAllowed && x.VerificationStatus == "verified"); return new LearnerLessonSummaryDto { Id = l.Id, TopicId = l.TopicId, TopicTitle = l.Topic?.Title, Title = l.Title, Slug = l.Slug, OrderIndex = l.OrderIndex, Status = l.Status, ContentType = v == null ? "text" : "video", HasVideo = v != null, VideoProvider = v?.Provider, YouTubeVideoId = v?.YouTubeVideoId }; }).ToList(),
            Topics = c.Topics.Where(t => t.IsActive).OrderBy(t => t.OrderIndex).Select(t => new LearnerTopicDto { Id = t.Id, ChapterId = t.ChapterId, Title = t.Title, Description = t.Description ?? "", OrderIndex = t.OrderIndex }).ToList()
        }).ToList();
    }

    public async Task<LearnerTopicDto> GetTopicDetailAsync(string topicId, CancellationToken ct = default)
    {
        var topic = await _db.ContentTopics
            .Include(t => t.Chapter).ThenInclude(c => c!.Subject)
            .Include(t => t.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(t => t.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(t => t.Lessons.Where(l => l.Status == "published"))
                .ThenInclude(l => l.Videos)
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == topicId && t.IsActive, ct);

        if (topic == null || !IsChapterVisibleToLearner(topic.Chapter))
            throw new NotFoundException($"Chủ đề '{topicId}' không tồn tại hoặc đã ngừng kích hoạt.");

        var publishedLessons = topic.Lessons
            .OrderBy(l => l.OrderIndex)
            .Select(l =>
            {
                var primaryVideo = l.Videos.FirstOrDefault(v => v.IsPublished && v.EmbedAllowed);
                return new LearnerLessonSummaryDto
                {
                    Id = l.Id,
                    TopicId = l.TopicId,
                    TopicTitle = topic.Title,
                    Title = l.Title,
                    Slug = l.Slug,
                    OrderIndex = l.OrderIndex,
                    Status = l.Status,
                    ContentType = "video",
                    HasVideo = l.Videos.Any(v => v.IsPublished),
                    VideoProvider = primaryVideo?.Provider ?? (l.Videos.Any() ? "youtube" : null),
                    YouTubeVideoId = primaryVideo?.YouTubeVideoId
                };
            })
            .ToList();

        return new LearnerTopicDto
        {
            Id = topic.Id,
            ChapterId = topic.ChapterId,
            Title = topic.Title,
            Description = topic.Description ?? string.Empty,
            OrderIndex = topic.OrderIndex,
            Lessons = publishedLessons
        };
    }

    public async Task<List<LearnerVideoDto>> GetLessonVideosAsync(string lessonId, CancellationToken ct = default)
    {
        var lesson = await _db.ContentLessons
            .Include(l => l.Chapter).ThenInclude(c => c!.Subject)
            .Include(l => l.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(l => l.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(l => l.Videos)
            .AsNoTracking()
            .FirstOrDefaultAsync(l => (l.Id == lessonId || l.Slug == lessonId) && l.Status == "published", ct);

        if (!IsLessonVisibleToLearner(lesson))
            throw new NotFoundException("Bài học không tồn tại hoặc chưa được xuất bản.");

        return lesson.Videos
            .Where(v => !v.IsArchived &&
                        v.IsPublished &&
                        v.VerificationStatus == "verified" &&
                        v.EmbedAllowed &&
                        (string.IsNullOrWhiteSpace(v.ResourceType) || v.ResourceType == LessonResourceTypes.Video) &&
                        LessonResourceValidator.IsSafeLearnerUrl(v.SourceUrl, v.ResourceType))
            .OrderBy(v => v.SortOrder)
            .ThenBy(v => v.CreatedAt)
            .Select(v => new LearnerVideoDto
            {
                Id = v.Id,
                Title = v.Title,
                Description = v.Description,
                Provider = v.Provider,
                SourceUrl = v.SourceUrl,
                EmbedUrl = v.EmbedUrl,
                YouTubeVideoId = v.YouTubeVideoId,
                ChannelName = v.ChannelName,
                IsPrimary = v.IsPrimary,
                AttributionText = v.AttributionText,
                DurationSeconds = v.DurationSeconds,
                ThumbnailUrl = v.ThumbnailUrl,
                EmbedAllowed = v.EmbedAllowed,
                VerificationStatus = v.VerificationStatus
            })
            .ToList();
    }

    public async Task<LearnerLessonDetailDto> GetLessonDetailAsync(string lessonId, CancellationToken ct = default)
    {
        var lesson = await _db.ContentLessons
            .Include(l => l.Chapter).ThenInclude(c => c!.Subject)
            .Include(l => l.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(l => l.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(l => l.Topic)
            .Include(l => l.Videos)
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == lessonId || l.Slug == lessonId, ct);

        if (!IsLessonVisibleToLearner(lesson))
            throw new NotFoundException("Bài học không tồn tại hoặc chưa được xuất bản.");

        var safePublishedResources = lesson.Videos
            .Where(v => !v.IsArchived &&
                        v.IsPublished &&
                        v.VerificationStatus == "verified" &&
                        LessonResourceValidator.IsSafeLearnerUrl(v.SourceUrl, v.ResourceType))
            .OrderBy(v => v.SortOrder)
            .ThenBy(v => v.CreatedAt)
            .ToList();

        var publishedVideos = safePublishedResources
            .Where(v => v.EmbedAllowed &&
                        (string.IsNullOrWhiteSpace(v.ResourceType) || v.ResourceType == LessonResourceTypes.Video))
            .Select(v => new LearnerVideoDto
            {
                Id = v.Id,
                Title = v.Title,
                Description = v.Description,
                Provider = v.Provider,
                SourceUrl = v.SourceUrl,
                EmbedUrl = v.EmbedUrl,
                YouTubeVideoId = v.YouTubeVideoId,
                ChannelName = v.ChannelName,
                IsPrimary = v.IsPrimary,
                AttributionText = v.AttributionText,
                DurationSeconds = v.DurationSeconds,
                ThumbnailUrl = v.ThumbnailUrl,
                EmbedAllowed = v.EmbedAllowed,
                VerificationStatus = v.VerificationStatus
            })
            .ToList();

        var publishedResources = safePublishedResources
            .Select(v => new LearnerResourceDto
            {
                Id = v.Id,
                ResourceType = string.IsNullOrWhiteSpace(v.ResourceType) ? LessonResourceTypes.Video : v.ResourceType,
                Title = v.Title,
                Description = v.Description,
                Provider = v.Provider,
                SourceUrl = v.SourceUrl,
                EmbedUrl = v.EmbedUrl,
                YouTubeVideoId = v.YouTubeVideoId,
                ChannelName = v.ChannelName,
                IsPrimary = v.IsPrimary,
                AttributionText = v.AttributionText,
                SourceName = v.SourceName,
                SourceLicense = v.SourceLicense,
                MimeType = v.MimeType,
                DurationSeconds = v.DurationSeconds,
                ThumbnailUrl = v.ThumbnailUrl,
                SortOrder = v.SortOrder,
                EmbedAllowed = v.EmbedAllowed
            })
            .ToList();

        var publishedBlocks = await _db.LessonContentBlocks
            .AsNoTracking()
            .Where(b => b.LessonId == lesson.Id && b.Status == "published")
            .OrderBy(b => b.OrderIndex)
            .ToListAsync(ct);

        var learnerBlocks = publishedBlocks.Select(b =>
        {
            using var doc = JsonDocument.Parse(b.PayloadJson);
            var sanitized = LessonContentBlockValidator.SanitizePayloadForLearner(b.BlockType, doc.RootElement.Clone());
            return new LearnerContentBlockDto
            {
                Id = b.Id,
                BlockType = b.BlockType,
                SchemaVersion = b.SchemaVersion,
                Payload = sanitized,
                OrderIndex = b.OrderIndex
            };
        }).ToList();

        var learnerObjectives = await _db.LessonObjectives
            .AsNoTracking()
            .Where(lo => lo.LessonId == lesson.Id && lo.Objective != null && lo.Objective.Status == "published")
            .OrderBy(lo => lo.OrderIndex)
            .Select(lo => $"{lo.Objective!.Code}: {lo.Objective.Title}")
            .ToListAsync(ct);

        return new LearnerLessonDetailDto
        {
            Id = lesson.Id,
            ChapterId = lesson.ChapterId,
            ChapterTitle = lesson.Chapter.Title,
            TopicId = lesson.TopicId,
            TopicTitle = lesson.Topic?.Title,
            SubjectId = lesson.Chapter.SubjectId ?? lesson.Chapter.CurriculumEdition?.Curriculum?.SubjectId ?? "",
            SubjectName = lesson.Chapter.Subject?.Name ?? lesson.Chapter.CurriculumEdition?.Curriculum?.Subject?.Name ?? "",
            GradeLevelId = lesson.Chapter.CurriculumEdition?.Curriculum?.GradeLevelId,
            CatalogSubjectId = lesson.Chapter.CurriculumEdition?.Curriculum?.SubjectId,
            CurriculumId = lesson.Chapter.CurriculumEdition?.CurriculumId,
            CurriculumEditionId = lesson.Chapter.CurriculumEditionId,
            Title = lesson.Title,
            Slug = lesson.Slug,
            OrderIndex = lesson.OrderIndex,
            ContentType = "video",
            SourceName = lesson.SourceName,
            SourceUrl = lesson.SourceUrl,
            SourceLicense = lesson.SourceLicense,
            Introduction = lesson.Introduction ?? string.Empty,
            LearningObjectives = SafeJsonArray(lesson.LearningObjectivesJson),
            Definitions = SafeJsonArray(lesson.DefinitionsJson),
            Formulas = SafeJsonArray(lesson.FormulasJson),
            Examples = SafeJsonArray(lesson.ExamplesJson),
            ImportantNotes = SafeJsonArray(lesson.ImportantNotesJson),
            SummaryPoints = SafeJsonArray(lesson.SummaryPointsJson),
            Videos = publishedVideos,
            Resources = publishedResources,
            ContentBlocks = learnerBlocks,
            Objectives = learnerObjectives
        };
    }

    public async Task<List<LearnerQuestionDto>> GetLessonQuestionsAsync(string lessonId, CancellationToken ct = default)
    {
        var lesson = await _db.ContentLessons
            .Include(l => l.Chapter).ThenInclude(c => c!.Subject)
            .Include(l => l.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(l => l.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .AsNoTracking()
            .FirstOrDefaultAsync(l => (l.Id == lessonId || l.Slug == lessonId) && l.Status == "published", ct);

        if (!IsLessonVisibleToLearner(lesson))
            throw new NotFoundException("Bài học không tồn tại hoặc chưa được xuất bản.");

        var questions = await _db.ContentQuestions
            .Where(q => q.LessonId == lesson.Id && q.Status == "published")
            .OrderBy(q => q.OrderIndex)
            .AsNoTracking()
            .ToListAsync(ct);

        return questions.Select(q => new LearnerQuestionDto
        {
            Id = q.Id,
            LessonId = q.LessonId ?? lessonId,
            Prompt = q.Prompt,
            Options = (q.Type ?? string.Empty).Trim().ToLowerInvariant().Replace('_', '-') is "multiple-choice" or "multiple-select" or "single-choice" or "mcq"
                ? ShuffleOptions(SafeDeserializeStringList(q.OptionsJson)) : SafeDeserializeStringList(q.OptionsJson),
            Topic = q.Topic,
            Difficulty = q.Difficulty,
            Type = q.Type,
            OrderIndex = q.OrderIndex
        }).ToList();
    }

    public async Task<CheckAnswerResponseDto> CheckQuestionAnswerAsync(
        string lessonId,
        string questionId,
        CheckAnswerRequestDto req,
        string? currentUserId,
        string clientIp,
        CancellationToken ct = default)
    {
        if (req == null || string.IsNullOrWhiteSpace(req.SelectedOption))
            throw new ValidationException("SelectedOption", "Vui lòng chọn một đáp án.");

        var clientKey = !string.IsNullOrEmpty(currentUserId)
            ? $"usr_{currentUserId}"
            : $"ip_{clientIp}";
        var rateLimitKey = $"check_rate_{clientKey}_{questionId}";

        if (_cache != null && _cache.TryGetValue<int>(rateLimitKey, out var failedCount) && failedCount >= 3)
        {
            throw new ValidationException("RateLimit", "Bạn đã thử sai quá 3 lần đối với câu hỏi này. Vui lòng ôn lại lý thuyết bài học và thử lại sau 2 phút.");
        }

        var question = await _db.ContentQuestions
            .Include(q => q.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.Subject)
            .Include(q => q.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(q => q.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .FirstOrDefaultAsync(q => q.Id == questionId && (q.LessonId == lessonId || (q.Lesson != null && q.Lesson.Slug == lessonId)) && q.Status == "published", ct);

        if (question == null || !IsLessonVisibleToLearner(question.Lesson))
        {
            throw new NotFoundException("Câu hỏi hoặc bài học không tồn tại hoặc chưa xuất bản.");
        }

        var selected = req.SelectedOption.Trim();
        var correct = question.CorrectAnswer.Trim();
        var options = SafeDeserializeStringList(question.OptionsJson);
        var correctIndex = ParseOptionIndex(correct, options.Count);
        var correctText = correctIndex >= 0 ? options[correctIndex] : correct;

        bool isCorrect = string.Equals(selected, correctText, StringComparison.OrdinalIgnoreCase);

        if (_cache != null)
        {
            if (isCorrect)
            {
                _cache.Remove(rateLimitKey);
            }
            else
            {
                int currentFailures = 0;
                _cache.TryGetValue<int>(rateLimitKey, out currentFailures);
                _cache.Set(rateLimitKey, currentFailures + 1, TimeSpan.FromMinutes(2));
            }
        }

        int scoreEarned = isCorrect ? (question.Difficulty switch
        {
            "hard" => 10,
            "medium" => 8,
            "easy" => 5,
            _ => 5
        }) : 0;

        await _auditWriter.WriteStaffAuditAsync(
            "question_attempt_checked",
            "content_question",
            question.Id,
            null,
            JsonSerializer.Serialize(new { lessonId, isCorrect, scoreEarned }),
            ct);

        await _db.SaveChangesAsync(ct);

        return new CheckAnswerResponseDto
        {
            QuestionId = question.Id,
            IsCorrect = isCorrect,
            CorrectAnswer = correctText,
            Explanation = question.Explanation,
            ScoreEarned = scoreEarned,
            Feedback = isCorrect ? "Chính xác! Làm rất tốt." : "Chưa chính xác. Hãy xem kỹ lời giải chi tiết bên dưới."
        };
    }

    public async Task<List<object>> GetMaterialsAsync(string? category = null, string? subjectId = null, string? search = null, CancellationToken ct = default)
    {
        var query = _db.ContentLessons.AsNoTracking()
            .Include(l => l.Chapter)
            .ThenInclude(c => c!.Subject)
            .Where(l => l.Status == "published");

        if (!string.IsNullOrWhiteSpace(subjectId) && subjectId != "all")
        {
            query = query.Where(l => l.Chapter != null && (l.Chapter.SubjectId == subjectId || (l.Chapter.Subject != null && l.Chapter.Subject.Code == subjectId)));
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(l => l.Title.ToLower().Contains(s) || (l.Introduction != null && l.Introduction.ToLower().Contains(s)));
        }

        var lessons = await query
            .OrderBy(l => l.Chapter!.OrderIndex)
            .ThenBy(l => l.OrderIndex)
            .ToListAsync(ct);

        var materials = lessons.Select(l =>
        {
            var hasFormulas = !string.IsNullOrWhiteSpace(l.FormulasJson) && l.FormulasJson != "[]";
            var itemCategory = hasFormulas ? "Công thức" : "Tài liệu";

            return new
            {
                id = l.Id,
                title = l.Title,
                category = itemCategory,
                subjectId = l.Chapter?.CurriculumEdition?.Curriculum?.SubjectId ?? l.Chapter?.SubjectId ?? "",
                subjectName = l.Chapter?.CurriculumEdition?.Curriculum?.Subject?.Name ?? l.Chapter?.Subject?.Name ?? "",
                snippet = !string.IsNullOrWhiteSpace(l.Introduction) ? l.Introduction : l.Title,
                pagesCount = Math.Max(3, (l.DefinitionsJson?.Length ?? 0) / 50 + 2),
                updatedAt = l.UpdatedAt.ToString("dd/MM/yyyy")
            };
        });

        if (!string.IsNullOrWhiteSpace(category) && category != "all" && category != "Đã lưu")
        {
            materials = materials.Where(m => m.category == category);
        }

        return materials.Cast<object>().ToList();
    }

    public async Task<object> GetQuestionBankAsync(
        string? subjectId = null,
        string? chapterId = null,
        string? lessonId = null,
        string? grade = null,
        string? difficulty = null,
        string? type = null,
        string? search = null,
        int page = 1,
        int pageSize = 50,
        bool isStaffOrAuthorized = false,
        CancellationToken ct = default)
    {
        var query = _db.ContentQuestions.AsNoTracking()
            .Include(q => q.QuestionSkills)
            .Include(q => q.Lesson)
                .ThenInclude(l => l!.Chapter)
                    .ThenInclude(c => c!.Subject)
            .Where(q => !q.IsDeleted && (q.Status == "published" || q.Status == "approved"));

        if (!string.IsNullOrWhiteSpace(subjectId) && subjectId != "all")
        {
            var sNorm1 = subjectId.Replace("-", "_").ToLowerInvariant();
            var sNorm2 = subjectId.Replace("_", "-").ToLowerInvariant();
            if (sNorm1 == "math")
            {
                query = query.Where(q => (q.SubjectId != null && q.SubjectId.ToLower().Contains("math")) ||
                                         (q.Lesson != null && q.Lesson.Chapter != null && q.Lesson.Chapter.SubjectId.ToLower().Contains("math")));
            }
            else
            {
                query = query.Where(q => q.SubjectId == sNorm1 || q.SubjectId == sNorm2 ||
                                         (q.Lesson != null && q.Lesson.Chapter != null && (q.Lesson.Chapter.SubjectId == sNorm1 || q.Lesson.Chapter.SubjectId == sNorm2)));
            }
        }

        if (!string.IsNullOrWhiteSpace(chapterId) && chapterId != "all")
        {
            query = query.Where(q => q.ChapterId == chapterId || (q.Lesson != null && q.Lesson.ChapterId == chapterId));
        }

        if (!string.IsNullOrWhiteSpace(lessonId) && lessonId != "all")
        {
            query = query.Where(q => q.LessonId == lessonId);
        }

        if (!string.IsNullOrWhiteSpace(grade) && grade != "all")
        {
            query = query.Where(q => q.Grade == grade || (q.Lesson != null && q.Lesson.Chapter != null && q.Lesson.Chapter.Subject != null && q.Lesson.Chapter.Subject.Grade == grade));
        }

        if (!string.IsNullOrWhiteSpace(difficulty) && difficulty != "all")
        {
            var diffNormalized = difficulty.ToLowerInvariant();
            query = query.Where(q => q.Difficulty.ToLower() == diffNormalized);
        }

        if (!string.IsNullOrWhiteSpace(type) && type != "all")
        {
            var norm1 = type.Replace("_", "-").ToLowerInvariant();
            var norm2 = type.Replace("-", "_").ToLowerInvariant();
            query = query.Where(q => q.Type.ToLower() == norm1 || q.Type.ToLower() == norm2);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(q => q.Prompt.ToLower().Contains(term) || q.Id.ToLower().Contains(term) || (q.Topic != null && q.Topic.ToLower().Contains(term)));
        }

        var total = await query.CountAsync(ct);
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 100);

        var questions = await query
            .OrderBy(q => q.OrderIndex)
            .ThenBy(q => q.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        var dtos = questions.Select(q => FormatQuestionBankItem(q, isStaffOrAuthorized)).ToList();
        return new { items = dtos, total, page = safePage, pageSize = safePageSize };
    }

    public async Task<object> GetQuestionBankStatsAsync(string? subjectId = null, string? grade = null, CancellationToken ct = default)
    {
        var query = _db.ContentQuestions.AsNoTracking()
            .Include(q => q.Lesson)
                .ThenInclude(l => l!.Chapter)
                    .ThenInclude(c => c!.Subject)
            .Where(q => !q.IsDeleted);

        if (!string.IsNullOrWhiteSpace(subjectId) && subjectId != "all")
        {
            var sNorm1 = subjectId.Replace("-", "_").ToLowerInvariant();
            var sNorm2 = subjectId.Replace("_", "-").ToLowerInvariant();
            if (sNorm1 == "math")
            {
                query = query.Where(q => (q.SubjectId != null && q.SubjectId.ToLower().Contains("math")) ||
                                         (q.Lesson != null && q.Lesson.Chapter != null && q.Lesson.Chapter.SubjectId.ToLower().Contains("math")));
            }
            else
            {
                query = query.Where(q => q.SubjectId == sNorm1 || q.SubjectId == sNorm2 ||
                                         (q.Lesson != null && q.Lesson.Chapter != null && (q.Lesson.Chapter.SubjectId == sNorm1 || q.Lesson.Chapter.SubjectId == sNorm2)));
            }
        }

        if (!string.IsNullOrWhiteSpace(grade) && grade != "all")
        {
            query = query.Where(q => q.Grade == grade || (q.Lesson != null && q.Lesson.Chapter != null && q.Lesson.Chapter.Subject != null && q.Lesson.Chapter.Subject.Grade == grade));
        }

        var grouped = await query
            .GroupBy(q => new { q.Status, q.Type, q.Difficulty })
            .Select(g => new { g.Key.Status, g.Key.Type, g.Key.Difficulty, Count = g.Count() })
            .ToListAsync(ct);

        var total = grouped.Where(g => g.Status == "published" || g.Status == "approved").Sum(g => g.Count);
        var approvedCount = total;
        var needsReviewCount = grouped.Where(g => g.Status == "in-review").Sum(g => g.Count);
        var draftCount = grouped.Where(g => g.Status == "draft").Sum(g => g.Count);
        var rejectedCount = grouped.Where(g => g.Status == "rejected").Sum(g => g.Count);

        var pub = grouped.Where(g => g.Status == "published" || g.Status == "approved").ToList();
        var byType = new Dictionary<string, int>
        {
            ["multiple_choice"] = pub.Where(g => g.Type == "multiple_choice" || g.Type == "multiple-choice").Sum(g => g.Count),
            ["true_false_group"] = pub.Where(g => g.Type == "true_false_group" || g.Type == "true-false-group").Sum(g => g.Count),
            ["short_answer"] = pub.Where(g => g.Type == "short_answer" || g.Type == "short-answer").Sum(g => g.Count)
        };

        var byCognitiveLevel = new Dictionary<string, int>
        {
            ["recognition"] = pub.Where(g => g.Difficulty == "easy" || g.Difficulty == "nhan_biet").Sum(g => g.Count),
            ["comprehension"] = pub.Where(g => g.Difficulty == "medium" || g.Difficulty == "thong_hieu").Sum(g => g.Count),
            ["application"] = pub.Where(g => g.Difficulty == "hard" || g.Difficulty == "van_dung").Sum(g => g.Count),
            ["high_application"] = pub.Where(g => g.Difficulty == "very_hard" || g.Difficulty == "van_dung_cao").Sum(g => g.Count)
        };

        return new
        {
            total,
            approvedCount,
            needsReviewCount,
            draftCount,
            rejectedCount,
            byType,
            byCognitiveLevel
        };
    }

    public async Task<object> GetQuestionBankDetailAsync(string questionId, bool isStaffOrAuthorized = false, CancellationToken ct = default)
    {
        var q = await _db.ContentQuestions.AsNoTracking()
            .Include(x => x.QuestionSkills)
            .Include(x => x.Lesson)
                .ThenInclude(l => l!.Chapter)
                    .ThenInclude(c => c!.Subject)
            .FirstOrDefaultAsync(x => x.Id == questionId && !x.IsDeleted && (x.Status == "published" || x.Status == "approved"), ct);

        if (q == null)
            throw new NotFoundException("Câu hỏi không tồn tại hoặc chưa được phê duyệt.");

        return FormatQuestionBankItem(q, isStaffOrAuthorized);
    }

    private static object FormatQuestionBankItem(ContentQuestion q, bool isStaffOrAuthorized = false)
    {
        var letters = new[] { "A", "B", "C", "D" };
        var rawOptions = SafeDeserializeStringList(q.OptionsJson);
        var options = rawOptions.Select((text, idx) => new
        {
            id = idx < letters.Length ? letters[idx] : $"O{idx + 1}",
            text = Regex.Replace(text, @"^[A-Da-d][.:)\s]+", "").Trim()
        }).ToList();

        var normalizedType = q.Type == "multiple-choice" ? "multiple_choice"
            : q.Type == "true-false-group" || q.Type == "true-false" || q.Type == "true_false" ? "true_false_group"
            : q.Type == "short-answer" ? "short_answer"
            : q.Type;

        var cognitiveLevel = q.Difficulty switch
        {
            "easy" or "nhan_biet" => "recognition",
            "medium" or "thong_hieu" => "comprehension",
            "hard" or "van_dung" => "application",
            "very_hard" or "van_dung_cao" => "high_application",
            _ => "comprehension"
        };

        var resolvedSubjectId = q.SubjectId ?? q.Lesson?.Chapter?.CurriculumEdition?.Curriculum?.SubjectId ?? q.Lesson?.Chapter?.SubjectId ?? "";

        if (normalizedType == "true_false_group")
        {
            var subLetters = new[] { "a", "b", "c", "d" };
            var correctTokens = (q.CorrectAnswer ?? "").Split(new[] { ',', ';', '|', ' ' }, StringSplitOptions.RemoveEmptyEntries);
            var subItems = new List<object>();
            bool hasMetadataSubItems = false;

            if (!string.IsNullOrWhiteSpace(q.MetadataJson))
            {
                try
                {
                    using var doc = JsonDocument.Parse(q.MetadataJson);
                    if (doc.RootElement.TryGetProperty("subItems", out var subItemsEl) && subItemsEl.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var el in subItemsEl.EnumerateArray())
                        {
                            var sId = el.TryGetProperty("id", out var idProp) ? idProp.GetString() ?? "" : "";
                            var sStatement = el.TryGetProperty("statement", out var statProp) ? statProp.GetString() ?? "" : "";
                            var sIsCorrect = el.TryGetProperty("isCorrect", out var corrProp) && corrProp.GetBoolean();
                            var sExplanation = el.TryGetProperty("explanation", out var expProp) ? expProp.GetString() : null;

                            if (isStaffOrAuthorized)
                            {
                                subItems.Add(new
                                {
                                    id = sId,
                                    statement = sStatement,
                                    isCorrect = sIsCorrect,
                                    explanation = sExplanation
                                });
                            }
                            else
                            {
                                subItems.Add(new
                                {
                                    id = sId,
                                    statement = sStatement
                                });
                            }
                        }
                        if (subItems.Count > 0)
                            hasMetadataSubItems = true;
                    }
                }
                catch { }
            }

            if (!hasMetadataSubItems)
            {
                for (int i = 0; i < 4; i++)
                {
                    var subId = i < subLetters.Length ? subLetters[i] : $"sub_{i + 1}";
                    var statement = i < rawOptions.Count ? rawOptions[i] : $"Mệnh đề ({subId})";
                    bool isCorrect = false;
                    if (i < correctTokens.Length)
                    {
                        var token = correctTokens[i].Trim().ToLowerInvariant();
                        isCorrect = token == "true" || token == "t" || token == "đ" || token == "dung" || token == "1";
                    }

                    if (isStaffOrAuthorized)
                    {
                        subItems.Add(new
                        {
                            id = subId,
                            statement = statement,
                            isCorrect = isCorrect,
                            explanation = (string?)null
                        });
                    }
                    else
                    {
                        subItems.Add(new
                        {
                            id = subId,
                            statement = statement
                        });
                    }
                }
            }

            if (isStaffOrAuthorized)
            {
                return new
                {
                    id = q.Id,
                    subjectId = resolvedSubjectId,
                    chapterId = q.ChapterId ?? q.Lesson?.ChapterId ?? "",
                    lessonId = q.LessonId ?? "",
                    skillIds = q.QuestionSkills?.Select(qs => qs.SkillId).ToList() ?? new List<string>(),
                    type = normalizedType,
                    stem = q.Prompt,
                    difficulty = q.Difficulty,
                    cognitiveLevel = cognitiveLevel,
                    subItems = subItems,
                    explanation = q.Explanation ?? "",
                    source = q.SourceType ?? "STUDY_AI Official",
                    reviewStatus = q.Status == "published" ? "approved" : q.Status,
                    createdAt = q.CreatedAt.ToString("o"),
                    updatedAt = q.UpdatedAt.ToString("o")
                };
            }

            return new
            {
                id = q.Id,
                subjectId = resolvedSubjectId,
                chapterId = q.ChapterId ?? q.Lesson?.ChapterId ?? "",
                lessonId = q.LessonId ?? "",
                skillIds = q.QuestionSkills?.Select(qs => qs.SkillId).ToList() ?? new List<string>(),
                type = normalizedType,
                stem = q.Prompt,
                difficulty = q.Difficulty,
                cognitiveLevel = cognitiveLevel,
                subItems = subItems,
                source = q.SourceType ?? "STUDY_AI Official",
                reviewStatus = q.Status == "published" ? "approved" : q.Status,
                createdAt = q.CreatedAt.ToString("o"),
                updatedAt = q.UpdatedAt.ToString("o")
            };
        }

        if (normalizedType == "short_answer")
        {
            var acceptedAnswers = new List<string>();
            string displayAnswer = q.CorrectAnswer ?? "";
            string? unit = null;

            if (!string.IsNullOrWhiteSpace(q.MetadataJson))
            {
                try
                {
                    using var doc = JsonDocument.Parse(q.MetadataJson);
                    if (doc.RootElement.TryGetProperty("acceptedAnswers", out var accEl) && accEl.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var el in accEl.EnumerateArray())
                        {
                            var val = el.GetString();
                            if (!string.IsNullOrWhiteSpace(val)) acceptedAnswers.Add(val);
                        }
                    }
                    if (doc.RootElement.TryGetProperty("displayAnswer", out var dispEl))
                    {
                        displayAnswer = dispEl.GetString() ?? displayAnswer;
                    }
                    if (doc.RootElement.TryGetProperty("unit", out var unitEl))
                    {
                        unit = unitEl.GetString();
                    }
                }
                catch { }
            }

            if (acceptedAnswers.Count == 0)
            {
                if (!string.IsNullOrWhiteSpace(q.CorrectAnswer))
                {
                    var tokens = q.CorrectAnswer.Split(new[] { ';', '|', ',' }, StringSplitOptions.RemoveEmptyEntries);
                    foreach (var t in tokens)
                    {
                        var trimmed = t.Trim();
                        if (!string.IsNullOrWhiteSpace(trimmed) && !acceptedAnswers.Contains(trimmed))
                            acceptedAnswers.Add(trimmed);
                    }
                }
                if (acceptedAnswers.Count == 0 && rawOptions.Count > 0)
                {
                    acceptedAnswers.AddRange(rawOptions);
                }
                if (acceptedAnswers.Count == 0 && !string.IsNullOrWhiteSpace(q.CorrectAnswer))
                {
                    acceptedAnswers.Add(q.CorrectAnswer.Trim());
                }
            }
            if (string.IsNullOrWhiteSpace(displayAnswer) && acceptedAnswers.Count > 0)
            {
                displayAnswer = acceptedAnswers[0];
            }

            if (isStaffOrAuthorized)
            {
                return new
                {
                    id = q.Id,
                    subjectId = resolvedSubjectId,
                    chapterId = q.ChapterId ?? q.Lesson?.ChapterId ?? "",
                    lessonId = q.LessonId ?? "",
                    skillIds = q.QuestionSkills?.Select(qs => qs.SkillId).ToList() ?? new List<string>(),
                    type = normalizedType,
                    stem = q.Prompt,
                    difficulty = q.Difficulty,
                    cognitiveLevel = cognitiveLevel,
                    acceptedAnswers = acceptedAnswers,
                    displayAnswer = displayAnswer,
                    unit = unit,
                    explanation = q.Explanation ?? "",
                    source = q.SourceType ?? "STUDY_AI Official",
                    reviewStatus = q.Status == "published" ? "approved" : q.Status,
                    createdAt = q.CreatedAt.ToString("o"),
                    updatedAt = q.UpdatedAt.ToString("o")
                };
            }

            return new
            {
                id = q.Id,
                subjectId = resolvedSubjectId,
                chapterId = q.ChapterId ?? q.Lesson?.ChapterId ?? "",
                lessonId = q.LessonId ?? "",
                skillIds = q.QuestionSkills?.Select(qs => qs.SkillId).ToList() ?? new List<string>(),
                type = normalizedType,
                stem = q.Prompt,
                difficulty = q.Difficulty,
                cognitiveLevel = cognitiveLevel,
                unit = unit,
                source = q.SourceType ?? "STUDY_AI Official",
                reviewStatus = q.Status == "published" ? "approved" : q.Status,
                createdAt = q.CreatedAt.ToString("o"),
                updatedAt = q.UpdatedAt.ToString("o")
            };
        }

        if (isStaffOrAuthorized)
        {
            return new
            {
                id = q.Id,
                subjectId = resolvedSubjectId,
                chapterId = q.ChapterId ?? q.Lesson?.ChapterId ?? "",
                lessonId = q.LessonId ?? "",
                skillIds = q.QuestionSkills?.Select(qs => qs.SkillId).ToList() ?? new List<string>(),
                type = normalizedType,
                stem = q.Prompt,
                difficulty = q.Difficulty,
                cognitiveLevel = cognitiveLevel,
                options = options,
                correctAnswer = q.CorrectAnswer,
                explanation = q.Explanation ?? "",
                source = q.SourceType ?? "STUDY_AI Official",
                reviewStatus = q.Status == "published" ? "approved" : q.Status,
                createdAt = q.CreatedAt.ToString("o"),
                updatedAt = q.UpdatedAt.ToString("o")
            };
        }

        return new
        {
            id = q.Id,
            subjectId = resolvedSubjectId,
            chapterId = q.ChapterId ?? q.Lesson?.ChapterId ?? "",
            lessonId = q.LessonId ?? "",
            skillIds = q.QuestionSkills?.Select(qs => qs.SkillId).ToList() ?? new List<string>(),
            type = normalizedType,
            stem = q.Prompt,
            difficulty = q.Difficulty,
            cognitiveLevel = cognitiveLevel,
            options = options,
            source = q.SourceType ?? "STUDY_AI Official",
            reviewStatus = q.Status == "published" ? "approved" : q.Status,
            createdAt = q.CreatedAt.ToString("o"),
            updatedAt = q.UpdatedAt.ToString("o")
        };
    }
}
