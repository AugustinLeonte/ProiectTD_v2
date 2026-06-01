using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SplitmateAPI.Data;
using SplitmateAPI.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace SplitmateAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class BankCardController : ControllerBase
    {
        private readonly SplitmateDbContext _context;

        public BankCardController(SplitmateDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<BankCard>>> GetBankCards([FromQuery] int userId)
        {
            if (userId <= 0)
            {
                return BadRequest("UserId este obligatoriu.");
            }

            var cards = await _context.BankCards
                .Where(bc => bc.UserId == userId)
                .ToListAsync();

            return Ok(cards);
        }

        [HttpPost]
        public async Task<ActionResult<BankCard>> CreateBankCard([FromBody] BankCard newCard)
        {
            if (newCard.UserId <= 0)
            {
                return BadRequest("UserId este obligatoriu.");
            }

            if (string.IsNullOrWhiteSpace(newCard.CardNumber) ||
                string.IsNullOrWhiteSpace(newCard.CardHolder) ||
                string.IsNullOrWhiteSpace(newCard.ExpiryDate))
            {
                return BadRequest("Numărul cardului, titularul și data de expirare sunt obligatorii.");
            }

            var userExists = await _context.Users.AnyAsync(u => u.Id == newCard.UserId);
            if (!userExists)
            {
                return BadRequest("Utilizatorul specificat nu există.");
            }

            newCard.IsVerified = false; // Must be verified interactively
            _context.BankCards.Add(newCard);

            // Log activity
            var last4 = newCard.CardNumber.Length >= 4 ? newCard.CardNumber.Substring(newCard.CardNumber.Length - 4) : "****";
            _context.ActivityLogs.Add(new ActivityLog
            {
                UserId = newCard.UserId,
                ActionDescription = $"A adăugat cardul {newCard.CardType} ending in {last4}.",
                Timestamp = DateTime.UtcNow
            });

            await _context.SaveChangesAsync();
            return Ok(newCard);
        }

        [HttpPost("{id}/verify")]
        public async Task<IActionResult> VerifyCard(int id)
        {
            var card = await _context.BankCards.FindAsync(id);
            if (card == null)
            {
                return NotFound("Cardul bancar nu a fost găsit.");
            }

            card.IsVerified = true;

            // Log activity
            var last4 = card.CardNumber.Length >= 4 ? card.CardNumber.Substring(card.CardNumber.Length - 4) : "****";
            _context.ActivityLogs.Add(new ActivityLog
            {
                UserId = card.UserId,
                ActionDescription = $"A verificat cardul {card.CardType} ending in {last4} pentru a putea efectua tranzacții.",
                Timestamp = DateTime.UtcNow
            });

            await _context.SaveChangesAsync();
            return Ok(new { message = "Cardul a fost verificat cu succes!", card });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteBankCard(int id)
        {
            var card = await _context.BankCards.FindAsync(id);
            if (card == null)
            {
                return NotFound("Cardul nu a fost găsit.");
            }

            // Log activity
            var last4 = card.CardNumber.Length >= 4 ? card.CardNumber.Substring(card.CardNumber.Length - 4) : "****";
            _context.ActivityLogs.Add(new ActivityLog
            {
                UserId = card.UserId,
                ActionDescription = $"A șters cardul {card.CardType} ending in {last4}.",
                Timestamp = DateTime.UtcNow
            });

            _context.BankCards.Remove(card);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Cardul a fost șters cu succes." });
        }
    }
}
