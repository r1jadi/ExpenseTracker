using ExpenseTracker.API.Models.Domain;

namespace ExpenseTracker.API.Repositories
{
    public interface IEkipiRepository
    {
        Task<List<Ekipi>> GetAllAsync();

        Task<Ekipi?> GetByIdAsync(int id);

        Task<Ekipi> CreateAsync(Ekipi ekipi);

        Task<Ekipi?> UpdateAsync(int id, Ekipi ekipi);

        Task<Ekipi> DeleteAsync(int id);
    }
}
