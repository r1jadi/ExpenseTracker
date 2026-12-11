using System.ComponentModel.DataAnnotations;

namespace ExpenseTracker.API.Contracts;

public record RegisterRequest(
    [Required, StringLength(40, MinimumLength = 3), RegularExpression(@"^[a-zA-Z0-9._-]+$", ErrorMessage = "Username can only contain letters, numbers, dots, dashes and underscores.")]
    string UserName,
    [Required, EmailAddress, StringLength(256)] string Email,
    [Required, StringLength(128, MinimumLength = 8)] string Password);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password);

public record UserDto(string Id, string UserName, string Email, IReadOnlyList<string> Roles);

public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);

public record UpdateProfileRequest(
    [Required, StringLength(40, MinimumLength = 3), RegularExpression(@"^[a-zA-Z0-9._-]+$", ErrorMessage = "Username can only contain letters, numbers, dots, dashes and underscores.")]
    string UserName,
    [Required, EmailAddress, StringLength(256)] string Email);

public record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required, StringLength(128, MinimumLength = 8)] string NewPassword);

public record AdminUserDto(string Id, string UserName, string Email, IReadOnlyList<string> Roles, bool IsLockedOut);

public record SetRolesRequest([Required] IReadOnlyList<string> Roles);
