using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;
using System.Xml.Linq;

namespace SplitmateAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CurrencyController : ControllerBase
    {
        private static Dictionary<string, decimal> _cachedRates = new();
        private static DateTime _lastFetched = DateTime.MinValue;
        private static readonly object _lock = new();

        [HttpGet("rates")]
        public async Task<ActionResult<Dictionary<string, decimal>>> GetRates()
        {
            lock (_lock)
            {
                // Cache rates for the current day to avoid hitting BNR repeatedly
                if (_lastFetched.Date == DateTime.UtcNow.Date && _cachedRates.Count > 0)
                {
                    return Ok(_cachedRates);
                }
            }

            try
            {
                using var client = new HttpClient();
                client.Timeout = TimeSpan.FromSeconds(5);
                var xmlString = await client.GetStringAsync("https://www.bnr.ro/nbrfxrates.xml");
                var doc = XDocument.Parse(xmlString);
                XNamespace ns = "http://www.bnr.ro/xsd";

                var newRates = new Dictionary<string, decimal>
                {
                    { "RON", 1.0m }
                };

                var rates = doc.Descendants(ns + "Rate");
                foreach (var rate in rates)
                {
                    var currency = rate.Attribute("currency")?.Value;
                    if (currency == "EUR" || currency == "USD" || currency == "GBP")
                    {
                        if (decimal.TryParse(rate.Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var parsedRate))
                        {
                            // BNR expresses rates like 1 EUR = X RON.
                            newRates[currency] = parsedRate;
                        }
                    }
                }

                // Verify we successfully parsed the major rates
                if (newRates.ContainsKey("EUR") && newRates.ContainsKey("USD") && newRates.ContainsKey("GBP"))
                {
                    lock (_lock)
                    {
                        _cachedRates = newRates;
                        _lastFetched = DateTime.UtcNow;
                    }
                    return Ok(newRates);
                }
            }
            catch (Exception)
            {
                // Silently fall back to constant BNR-equivalent rates
            }

            // Fallback rates if BNR is unreachable or XML parse fails
            var fallback = new Dictionary<string, decimal>
            {
                { "RON", 1.0m },
                { "EUR", 4.9750m },
                { "USD", 4.5820m },
                { "GBP", 5.8210m }
            };

            lock (_lock)
            {
                _cachedRates = fallback;
                _lastFetched = DateTime.UtcNow;
            }

            return Ok(fallback);
        }
    }
}
