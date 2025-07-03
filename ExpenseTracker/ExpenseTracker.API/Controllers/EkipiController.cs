using AutoMapper;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Models.Domain;
using ExpenseTracker.API.Models.DTO;
using ExpenseTracker.API.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace ExpenseTracker.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class EkipiController : ControllerBase
    {
        private readonly ExpenseTrackerDbContext dbContext;
        private readonly IEkipiRepository ekipiRepository;
        private readonly IMapper mapper;

        public EkipiController(ExpenseTrackerDbContext dbContext,
            IEkipiRepository ekipiRepository,
            IMapper mapper)
        {
            this.dbContext = dbContext;
            this.ekipiRepository = ekipiRepository;
            this.mapper = mapper;
        }

        [HttpPost]

        public async Task<IActionResult> Create([FromBody] AddEkipiDto addEkipiDto)
        {

            var categoryDomainModel = mapper.Map<Ekipi>(addEkipiDto);

            try
            {
                dbContext.Ekipet.Add(categoryDomainModel);
                await dbContext.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                return StatusCode(500, "An error occurred while saving the ekipi.");
            }

            var categoryDto = mapper.Map<Ekipi>(categoryDomainModel);
            return Ok(categoryDto);
        }

        [HttpGet]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetAll()
        {
            var categories = await ekipiRepository.GetAllAsync();

            var categoriesDto = mapper.Map<List<EkipiDto>>(categories);

            return Ok(categoriesDto);
        }

        [HttpGet]
        [Route("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetById([FromRoute] int id)
        {
            var category = await ekipiRepository.GetByIdAsync(id);

            if (category == null)
            {
                return NotFound();
            }

            return Ok(mapper.Map<EkipiDto>(category));
        }

        [HttpPut]
        [Route("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Update([FromRoute] int id, [FromBody] UpdateEkipiDto updateEkipiDto)
        {
            var categoryDomainModel = mapper.Map<Ekipi>(updateEkipiDto);

            categoryDomainModel = await ekipiRepository.UpdateAsync(id, categoryDomainModel);

            if (categoryDomainModel == null)
            {
                return NotFound();
            }

            var categoryDto = mapper.Map<EkipiDto>(categoryDomainModel);

            return Ok(categoryDto);
        }

        [HttpDelete]
        [Route("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Delete([FromRoute] int id)
        {
            var categoryDomainModel = await ekipiRepository.DeleteAsync(id);

            if (categoryDomainModel == null)
            {
                return NotFound();
            }

            var categoryDto = mapper.Map<EkipiDto>(categoryDomainModel);

            return Ok(categoryDto);
        }
    }
}
