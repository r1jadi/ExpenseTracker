using ExpenseTracker.API.Data;
using ExpenseTracker.API.Models.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Repositories
{
    public class GaraRepository : IGaraRepository
    {
        private readonly ExpenseTrackerDbContext dbContext;
        public GaraRepository(ExpenseTrackerDbContext dbContext)
        {
            this.dbContext = dbContext;
        }

        public async Task<Gara> CreateAsync(Gara gara)
        {
            await dbContext.Garat.AddAsync(gara);
            await dbContext.SaveChangesAsync();
            return gara;
        }

        public async Task<Gara> DeleteAsync(int id)
        {
            var existingGara = await dbContext.Garat.FirstOrDefaultAsync(x => x.GaraID == id);

            if (existingGara == null)
            {
                return null;
            }

            dbContext.Garat.Remove(existingGara);

            await dbContext.SaveChangesAsync();

            return existingGara;
        }

        public async Task<List<Gara>> GetAllAsync()
        {
            return await dbContext.Garat.ToListAsync();
        }

        public async Task<Gara?> GetByIdAsync(int id)
        {
            return await dbContext.Garat.FirstOrDefaultAsync(x => x.GaraID == id);
        }

        public async Task<Gara?> UpdateAsync(int id, Gara gara)
        {
            var existingGara = await dbContext.Garat.FirstOrDefaultAsync(x => x.GaraID == id);

            if (existingGara == null)
            {
                return null;
            }

            existingGara.EmriGares = gara.EmriGares;
            existingGara.LlojiGares = gara.LlojiGares;
            

            await dbContext.SaveChangesAsync();

            return existingGara;
        }
    }
}
