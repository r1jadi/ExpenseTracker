using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.API.Controllers;

public static class ControllerExtensions
{
    /// <summary>Returns a 400 ValidationProblem shaped like the automatic model-validation errors.</summary>
    public static ActionResult ValidationError(this ControllerBase controller, string field, string message)
    {
        controller.ModelState.AddModelError(ToCamel(field), message);
        return controller.ValidationProblem(controller.ModelState);
    }

    public static ActionResult IdentityErrors(this ControllerBase controller, IdentityResult result)
    {
        foreach (var error in result.Errors)
        {
            var field = error.Code switch
            {
                var c when c.Contains("Password") => "password",
                var c when c.Contains("UserName") => "userName",
                var c when c.Contains("Email") => "email",
                _ => "",
            };
            controller.ModelState.AddModelError(field, error.Description);
        }
        return controller.ValidationProblem(controller.ModelState);
    }

    private static string ToCamel(string s) => string.IsNullOrEmpty(s) ? s : char.ToLowerInvariant(s[0]) + s[1..];
}
