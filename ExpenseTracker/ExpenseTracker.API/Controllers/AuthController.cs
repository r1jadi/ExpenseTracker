using ExpenseTracker.API.Auth;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ExpenseTracker.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    UserManager<IdentityUser> users,
    SignInManager<IdentityUser> signIn,
    TokenService tokens) : ControllerBase
{
    /// <summary>Creates an account. New accounts always get the "User" role; only admins can grant "Admin".</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        if (await users.FindByEmailAsync(request.Email) is not null)
        {
            return this.ValidationError(nameof(request.Email), "An account with this email already exists.");
        }

        var user = new IdentityUser { UserName = request.UserName, Email = request.Email };
        var result = await users.CreateAsync(user, request.Password);
        if (!result.Succeeded) return this.IdentityErrors(result);

        await users.AddToRoleAsync(user, Roles.User);
        return await CreateAuthResponse(user);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email);
        if (user is null) return InvalidCredentials();

        var check = await signIn.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (check.IsLockedOut)
        {
            return Problem(statusCode: StatusCodes.Status423Locked, title: "Account locked",
                detail: "Too many failed attempts. Try again in a few minutes.");
        }
        if (!check.Succeeded) return InvalidCredentials();

        return await CreateAuthResponse(user);
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await users.FindByIdAsync(User.GetUserId());
        if (user is null) return Unauthorized();
        return await ToDto(user);
    }

    /// <summary>Updates username/email and returns a fresh token that contains the new values.</summary>
    [HttpPut("me")]
    [Authorize]
    public async Task<ActionResult<AuthResponse>> UpdateProfile(UpdateProfileRequest request)
    {
        var user = await users.FindByIdAsync(User.GetUserId());
        if (user is null) return Unauthorized();

        var existing = await users.FindByEmailAsync(request.Email);
        if (existing is not null && existing.Id != user.Id)
        {
            return this.ValidationError(nameof(request.Email), "An account with this email already exists.");
        }

        user.UserName = request.UserName;
        user.Email = request.Email;
        var result = await users.UpdateAsync(user);
        if (!result.Succeeded) return this.IdentityErrors(result);

        return await CreateAuthResponse(user);
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var user = await users.FindByIdAsync(User.GetUserId());
        if (user is null) return Unauthorized();

        var result = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        return result.Succeeded ? NoContent() : this.IdentityErrors(result);
    }

    private ObjectResult InvalidCredentials() =>
        Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Invalid email or password.");

    private async Task<AuthResponse> CreateAuthResponse(IdentityUser user)
    {
        var dto = await ToDto(user);
        var (token, expires) = tokens.CreateToken(user, dto.Roles);
        return new AuthResponse(token, expires, dto);
    }

    private async Task<UserDto> ToDto(IdentityUser user) =>
        new(user.Id, user.UserName ?? "", user.Email ?? "", [.. await users.GetRolesAsync(user)]);
}
