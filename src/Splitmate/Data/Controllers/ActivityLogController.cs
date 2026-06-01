using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SplitmateAPI.Data;
using SplitmateAPI.Models;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace SplitmateAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ActivityLogController : ControllerBase
    {
        private readonly SplitmateDbContext _context;

        public ActivityLogController(SplitmateDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<ActivityLog>>> GetLogs([FromQuery] int userId)
        {
            if (userId <= 0)
            {
                return BadRequest("UserId este obligatoriu.");
            }

            var logs = await _context.ActivityLogs
                .Where(al => al.UserId == userId)
                .OrderByDescending(al => al.Timestamp)
                .Take(50) // Return last 50 entries
                .ToListAsync();

            return Ok(logs);
        }
    }
}
