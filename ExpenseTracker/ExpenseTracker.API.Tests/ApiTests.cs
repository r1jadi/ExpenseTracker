using Microsoft.IdentityModel.JsonWebTokens;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Controllers;
using ExpenseTracker.API.Domain;
using ExpenseTracker.API.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ExpenseTracker.API.Tests;

[Collection(ApiCollection.Name)]
public class AuthTests(ApiFactory api)
{
    [Fact]
    public async Task Register_ignores_requested_roles_and_never_grants_admin()
    {
        var client = api.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            userName = "sneaky",
            email = "sneaky@tests.local",
            password = "password123",
            roles = new[] { "Admin" }, // the old API honoured this
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var auth = await response.Read<AuthResponse>();
        Assert.Equal(["User"], auth.User.Roles);

        var token = new JsonWebToken(auth.Token);
        Assert.DoesNotContain(token.Claims, c => c.Type == "role" && c.Value == "Admin");
    }

    [Fact]
    public async Task Login_with_wrong_password_returns_401()
    {
        var response = await api.CreateClient().PostAsJsonAsync("/api/auth/login",
            new { email = ApiFactory.AdminEmail, password = "wrong-password" });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Endpoints_require_a_token()
    {
        var client = api.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/expenses")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/categories")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health")).StatusCode);
    }

    [Fact]
    public async Task Regular_users_cannot_use_admin_endpoints()
    {
        var user = await api.CreateUserClientAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync("/api/admin/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.PostAsJsonAsync("/api/categories",
            new { name = "Hacked", color = "#000000" })).StatusCode);
    }
}

[Collection(ApiCollection.Name)]
public class ExpenseTests(ApiFactory api)
{
    private static object NewExpense(decimal amount = 10, string date = "2026-03-15", int categoryId = 1) =>
        new { amount, date, description = "Test", categoryId, currencyId = 1 };

    [Fact]
    public async Task Users_only_see_and_change_their_own_expenses()
    {
        var alice = await api.CreateUserClientAsync();
        var bob = await api.CreateUserClientAsync();

        var created = await (await alice.PostAsJsonAsync("/api/expenses", NewExpense())).Read<ExpenseDto>();

        Assert.Empty(await (await bob.GetAsync("/api/expenses")).Read<List<ExpenseDto>>());
        Assert.Equal(HttpStatusCode.NotFound, (await bob.GetAsync($"/api/expenses/{created.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.PutAsJsonAsync($"/api/expenses/{created.Id}", NewExpense(99))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.DeleteAsync($"/api/expenses/{created.Id}")).StatusCode);

        var aliceList = await (await alice.GetAsync("/api/expenses")).Read<List<ExpenseDto>>();
        Assert.Equal(10m, Assert.Single(aliceList).Amount);
    }

    [Fact]
    public async Task Invalid_input_returns_camelCase_validation_errors()
    {
        var client = await api.CreateUserClientAsync();
        var response = await client.PostAsJsonAsync("/api/expenses", new { amount = -5 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var errors = body.GetProperty("errors");
        Assert.True(errors.TryGetProperty("amount", out _));
        Assert.True(errors.TryGetProperty("date", out _));
        Assert.True(errors.TryGetProperty("categoryId", out _));
    }

    [Fact]
    public async Task Search_is_case_insensitive_and_treats_wildcards_literally()
    {
        var client = await api.CreateUserClientAsync();
        await client.PostAsJsonAsync("/api/expenses", new { amount = 4, date = "2026-03-01", description = "Coffee 50% off", categoryId = 1, currencyId = 1 });
        await client.PostAsJsonAsync("/api/expenses", new { amount = 9, date = "2026-03-02", description = "Coffee 500 beans", categoryId = 1, currencyId = 1 });

        var coffee = await (await client.GetAsync("/api/expenses?search=COFFEE")).Read<List<ExpenseDto>>();
        Assert.Equal(2, coffee.Count);

        var percent = await (await client.GetAsync("/api/expenses?search=" + Uri.EscapeDataString("50%"))).Read<List<ExpenseDto>>();
        Assert.Equal("Coffee 50% off", Assert.Single(percent).Description);
    }

    [Fact]
    public async Task Cannot_use_another_users_tag_or_payment_method()
    {
        var alice = await api.CreateUserClientAsync();
        var bob = await api.CreateUserClientAsync();
        var bobsTag = await (await bob.PostAsJsonAsync("/api/tags", new { name = "bob-only" })).Read<TagDto>();

        var response = await alice.PostAsJsonAsync("/api/expenses",
            new { amount = 5, date = "2026-03-01", categoryId = 1, currencyId = 1, tagIds = new[] { bobsTag.Id } });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Filters_and_tags_work_and_deleting_a_used_tag_keeps_the_expense()
    {
        var client = await api.CreateUserClientAsync();
        var tag = await (await client.PostAsJsonAsync("/api/tags", new { name = "holiday" })).Read<TagDto>();
        await client.PostAsJsonAsync("/api/expenses",
            new { amount = 40, date = "2026-02-10", categoryId = 9, currencyId = 1, tagIds = new[] { tag.Id } });
        await client.PostAsJsonAsync("/api/expenses", NewExpense(5, "2026-03-01", 1));

        var feb = await (await client.GetAsync("/api/expenses?from=2026-02-01&to=2026-02-28")).Read<List<ExpenseDto>>();
        Assert.Equal("holiday", Assert.Single(Assert.Single(feb).Tags).Name);
        var tagged = await (await client.GetAsync($"/api/expenses?tagId={tag.Id}")).Read<List<ExpenseDto>>();
        Assert.Single(tagged);

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/tags/{tag.Id}")).StatusCode);
        var all = await (await client.GetAsync("/api/expenses")).Read<List<ExpenseDto>>();
        Assert.Equal(2, all.Count);
        Assert.All(all, e => Assert.Empty(e.Tags));
    }
}

[Collection(ApiCollection.Name)]
public class BudgetAndNotificationTests(ApiFactory api)
{
    [Fact]
    public async Task Going_over_a_budget_creates_a_single_notification()
    {
        var client = await api.CreateUserClientAsync();
        var today = DateOnly.FromDateTime(DateTime.Now).ToString("yyyy-MM-dd");
        await client.PostAsJsonAsync("/api/budgets", new { categoryId = 2, currencyId = 1, limit = 100, period = "Monthly" });

        await client.PostAsJsonAsync("/api/expenses", new { amount = 85, date = today, categoryId = 2, currencyId = 1 });
        await client.PostAsJsonAsync("/api/expenses", new { amount = 20, date = today, categoryId = 2, currencyId = 1 });
        await client.PostAsJsonAsync("/api/expenses", new { amount = 20, date = today, categoryId = 2, currencyId = 1 });

        var budgets = await (await client.GetAsync("/api/budgets")).Read<List<BudgetDto>>();
        Assert.Equal(125m, Assert.Single(budgets).Spent);

        var notifications = await (await client.GetAsync("/api/notifications")).Read<List<NotificationDto>>();
        Assert.Single(notifications, n => n.Type == NotificationType.BudgetWarning);
        Assert.Single(notifications, n => n.Type == NotificationType.BudgetExceeded);
    }

    [Fact]
    public async Task Duplicate_budget_is_rejected()
    {
        var client = await api.CreateUserClientAsync();
        var budget = new { categoryId = 3, currencyId = 1, limit = 100, period = "Monthly" };
        Assert.Equal(HttpStatusCode.Created, (await client.PostAsJsonAsync("/api/budgets", budget)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/budgets", budget)).StatusCode);
    }
}

[Collection(ApiCollection.Name)]
public class RecurringTests(ApiFactory api)
{
    [Fact]
    public async Task Due_recurring_expenses_become_real_expenses()
    {
        var client = await api.CreateUserClientAsync();
        var template = await (await client.PostAsJsonAsync("/api/recurring-expenses", new
        {
            description = "Rent", categoryId = 3, currencyId = 1, amount = 500, interval = "Monthly", nextDueDate = "2026-01-01",
        })).Read<RecurringExpenseDto>();

        using (var scope = api.Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<RecurringProcessor>().RunAsync(new DateOnly(2026, 3, 15));
        }

        var expenses = await (await client.GetAsync("/api/expenses")).Read<List<ExpenseDto>>();
        Assert.Equal(3, expenses.Count); // Jan, Feb, Mar
        Assert.All(expenses, e => Assert.Equal(template.Id, e.RecurringExpenseId));

        var updated = await (await client.GetAsync($"/api/recurring-expenses/{template.Id}")).Read<RecurringExpenseDto>();
        Assert.Equal(new DateOnly(2026, 4, 1), updated.NextDueDate);

        // Deleting the template keeps the expenses it created.
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/recurring-expenses/{template.Id}")).StatusCode);
        Assert.Equal(3, (await (await client.GetAsync("/api/expenses")).Read<List<ExpenseDto>>()).Count);
    }
}

[Collection(ApiCollection.Name)]
public class DashboardAndAdminTests(ApiFactory api)
{
    [Fact]
    public async Task Dashboard_sums_the_selected_month()
    {
        var client = await api.CreateUserClientAsync();
        await client.PostAsJsonAsync("/api/expenses", new { amount = 30, date = "2026-05-03", categoryId = 1, currencyId = 1 });
        await client.PostAsJsonAsync("/api/expenses", new { amount = 20, date = "2026-05-20", categoryId = 2, currencyId = 1 });
        await client.PostAsJsonAsync("/api/expenses", new { amount = 99, date = "2026-05-20", categoryId = 2, currencyId = 2 }); // USD, excluded
        await client.PostAsJsonAsync("/api/incomes", new { amount = 1000, date = "2026-05-01", source = "Salary", currencyId = 1 });

        var dashboard = await (await client.GetAsync("/api/dashboard?month=2026-05&currencyId=1")).Read<DashboardDto>();

        Assert.Equal(50m, dashboard.TotalExpenses);
        Assert.Equal(1000m, dashboard.TotalIncome);
        Assert.Equal(2, dashboard.ByCategory.Count);
        Assert.Equal(6, dashboard.Trend.Count);
        Assert.Equal(2, dashboard.AvailableCurrencies.Count);
    }

    [Fact]
    public async Task Admin_can_promote_and_delete_users_with_data()
    {
        var admin = await api.CreateAdminClientAsync();
        var name = "victim" + Guid.NewGuid().ToString("N")[..6];
        var user = await api.CreateUserClientAsync(name);

        // Give the user data in every table, including the links SQL Server can't cascade.
        var tag = await (await user.PostAsJsonAsync("/api/tags", new { name = "t" })).Read<TagDto>();
        var pm = await (await user.PostAsJsonAsync("/api/payment-methods", new { name = "Visa", type = "Card" })).Read<PaymentMethodDto>();
        await user.PostAsJsonAsync("/api/expenses", new { amount = 1, date = "2026-01-01", categoryId = 1, currencyId = 1, paymentMethodId = pm.Id, tagIds = new[] { tag.Id } });
        await user.PostAsJsonAsync("/api/recurring-expenses", new { description = "x", categoryId = 1, currencyId = 1, amount = 1, interval = "Weekly", nextDueDate = "2030-01-01" });
        await user.PostAsJsonAsync("/api/goals", new { name = "Car", currencyId = 1, targetAmount = 100, savedAmount = 0 });
        await user.PutAsJsonAsync("/api/settings", new { defaultCurrencyId = 1 });

        var users = await (await admin.GetAsync("/api/admin/users")).Read<List<AdminUserDto>>();
        var target = users.Single(u => u.UserName == name);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/admin/users/{target.Id}/roles", new { roles = new[] { "Admin" } })).StatusCode);
        users = await (await admin.GetAsync("/api/admin/users")).Read<List<AdminUserDto>>();
        Assert.Contains("Admin", users.Single(u => u.Id == target.Id).Roles);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/admin/users/{target.Id}")).StatusCode);
        Assert.Equal(0, api.WithDb(db => db.Expenses.Count(e => e.UserId == target.Id)));
        Assert.Equal(0, api.WithDb(db => db.Users.Count(u => u.Id == target.Id)));
    }

    [Fact]
    public async Task Category_in_use_cannot_be_deleted()
    {
        var admin = await api.CreateAdminClientAsync();
        var category = await (await admin.PostAsJsonAsync("/api/categories", new { name = "Pets " + Guid.NewGuid().ToString("N")[..4], color = "#123456" })).Read<CategoryDto>();
        var user = await api.CreateUserClientAsync();
        await user.PostAsJsonAsync("/api/expenses", new { amount = 3, date = "2026-01-01", categoryId = category.Id, currencyId = 1 });

        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/categories/{category.Id}")).StatusCode);
    }
}
