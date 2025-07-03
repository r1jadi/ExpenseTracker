using ExpenseTracker.API.Data;
using ExpenseTracker.API.Models.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Repositories
{
    public class EkipiRepository : IEkipiRepository
    {

        private readonly ExpenseTrackerDbContext dbContext;

        public EkipiRepository(ExpenseTrackerDbContext dbContext)
        {
            this.dbContext = dbContext;
        }

        public async Task<Ekipi> CreateAsync(Ekipi ekipi)
        {
            await dbContext.Ekipet.AddAsync(ekipi);
            await dbContext.SaveChangesAsync();
            return ekipi;
        }

        public async Task<Ekipi> DeleteAsync(int id)
        {
            var existingEkipi = await dbContext.Ekipet.FirstOrDefaultAsync(x => x.EkipiID == id);

            if (existingEkipi == null)
            {
                return null;
            }

            dbContext.Ekipet.Remove(existingEkipi);

            await dbContext.SaveChangesAsync();

            return existingEkipi;
        }

        public async Task<List<Ekipi>> GetAllAsync()
        {
            return await dbContext.Ekipet.Include("Gara").ToListAsync();
        }

        public async Task<Ekipi?> GetByIdAsync(int id)
        {
            return await dbContext.Ekipet
                .Include("Gara")
                .FirstOrDefaultAsync(x => x.EkipiID == id);
        }

        public async Task<Ekipi?> UpdateAsync(int id, Ekipi ekipi)
        {
            var existingEkipi = await dbContext.Ekipet.FirstOrDefaultAsync(x => x.EkipiID == id);

            if (existingEkipi == null)
            {
                return null;
            }

            existingEkipi.EmriEkipit = ekipi.EmriEkipit;
            existingEkipi.NumriPjesetareve = ekipi.NumriPjesetareve;
            existingEkipi.ID_Gara = ekipi.ID_Gara;


            await dbContext.SaveChangesAsync();

            return existingEkipi;
        }
    }
}
