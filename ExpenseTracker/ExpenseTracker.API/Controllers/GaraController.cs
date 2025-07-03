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
    public class GaraController : ControllerBase
    {
        private readonly ExpenseTrackerDbContext dbContext;
        private readonly IGaraRepository garaRepository;
        private readonly IMapper mapper;

        public GaraController(ExpenseTrackerDbContext dbContext,
            IGaraRepository garaRepository,
            IMapper mapper)
        {
            this.dbContext = dbContext;
            this.garaRepository = garaRepository;
            this.mapper = mapper;
        }

        [HttpPost]

        public async Task<IActionResult> Create([FromBody] AddGaraDto addGaraDto)
        {

            var categoryDomainModel = mapper.Map<Gara>(addGaraDto);

            try
            {
                dbContext.Garat.Add(categoryDomainModel);
                await dbContext.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                return StatusCode(500, "An error occurred while saving the gara.");
            }

            var categoryDto = mapper.Map<Gara>(categoryDomainModel);
            return Ok(categoryDto);
        }

        [HttpGet]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetAll()
        {
            var categories = await garaRepository.GetAllAsync();

            var categoriesDto = mapper.Map<List<GaraDto>>(categories);

            return Ok(categoriesDto);
        }

        [HttpGet]
        [Route("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetById([FromRoute] int id)
        {
            var category = await garaRepository.GetByIdAsync(id);

            if (category == null)
            {
                return NotFound();
            }

            return Ok(mapper.Map<GaraDto>(category));
        }

        [HttpPut]
        [Route("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Update([FromRoute] int id, [FromBody] UpdateGaraDto updateGaraDto)
        {
            var categoryDomainModel = mapper.Map<Gara>(updateGaraDto);

            categoryDomainModel = await garaRepository.UpdateAsync(id, categoryDomainModel);

            if (categoryDomainModel == null)
            {
                return NotFound();
            }

            var categoryDto = mapper.Map<GaraDto>(categoryDomainModel);

            return Ok(categoryDto);
        }

        [HttpDelete]
        [Route("{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Delete([FromRoute] int id)
        {
            var categoryDomainModel = await garaRepository.DeleteAsync(id);

            if (categoryDomainModel == null)
            {
                return NotFound();
            }

            var categoryDto = mapper.Map<GaraDto>(categoryDomainModel);

            return Ok(categoryDto);
        }
    }
}
