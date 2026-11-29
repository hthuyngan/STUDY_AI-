using System.Net;
using System.Net.Mail;

namespace StudyAI.Features.Support;

public interface ISupportEmailService
{
    Task SendReplyAsync(
        string toEmail,
        string toName,
        string ticketCode,
        string ticketSubject,
        string replyBody,
        CancellationToken ct = default);
}

public class SmtpSupportEmailService : ISupportEmailService
{
    private readonly IConfiguration _config;

    public SmtpSupportEmailService(IConfiguration config)
    {
        _config = config;
    }

    public async Task SendReplyAsync(
        string toEmail,
        string toName,
        string ticketCode,
        string ticketSubject,
        string replyBody,
        CancellationToken ct = default)
    {
        var host = _config["Email:SmtpHost"]?.Trim();
        var fromAddress = _config["Email:FromAddress"]?.Trim();
        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(fromAddress))
        {
            throw new InvalidOperationException("Dịch vụ email chưa được cấu hình. Vui lòng cấu hình SMTP trước khi gửi phản hồi.");
        }

        var port = int.TryParse(_config["Email:SmtpPort"], out var p) && p > 0 ? p : 587;
        var enableSsl = !bool.TryParse(_config["Email:EnableSsl"], out var ssl) || ssl;
        var username = _config["Email:Username"]?.Trim();
        var password = _config["Email:Password"];
        var fromName = _config["Email:FromName"]?.Trim();
        if (string.IsNullOrWhiteSpace(fromName))
        {
            fromName = "StudyAI Support";
        }

        MailAddress toAddr;
        try
        {
            toAddr = new MailAddress(toEmail, string.IsNullOrWhiteSpace(toName) ? toEmail : toName);
        }
        catch (FormatException)
        {
            throw new ArgumentException("Địa chỉ email người nhận không hợp lệ.");
        }

        using var message = new MailMessage
        {
            From = new MailAddress(fromAddress, fromName),
            Subject = $"[{ticketCode}] Phản hồi: {ticketSubject}",
            Body = replyBody,
            IsBodyHtml = false
        };
        message.To.Add(toAddr);

        using var client = new SmtpClient(host, port)
        {
            EnableSsl = enableSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false
        };

        if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrEmpty(password))
        {
            client.Credentials = new NetworkCredential(username, password);
        }

        try
        {
            await client.SendMailAsync(message, ct);
        }
        catch (SmtpException)
        {
            throw new InvalidOperationException("Không thể kết nối máy chủ SMTP hoặc gửi email thất bại. Vui lòng thử lại sau.");
        }
    }
}
