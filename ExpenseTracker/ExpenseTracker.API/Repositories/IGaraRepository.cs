using ExpenseTracker.API.Models.Domain;

namespace ExpenseTracker.API.Repositories
{
    public interface IGaraRepository
    {
        Task<List<Gara>> GetAllAsync();

        Task<Gara?> GetByIdAsync(int id);

        Task<Gara> CreateAsync(Gara gara);

        Task<Gara?> UpdateAsync(int id, Gara gara);

        Task<Gara> DeleteAsync(int id);
    }
}
