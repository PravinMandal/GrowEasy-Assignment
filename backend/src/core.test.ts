import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCsvBuffer, chunkArray } from "./services/csvParser.js";
import {
  inferFieldMapping,
  mapRowHeuristically,
  shouldSkipRecord,
} from "./services/heuristicMapper.js";
import {
  normalizeCrmStatus,
  normalizeDataSource,
  splitCountryAndMobile,
  sanitizeCrmRecord,
} from "./utils/normalize.js";

describe("csvParser", () => {
  it("parses headers and rows", () => {
    const csv = "Full Name,Email,Phone\nJohn Doe,john@ex.com,+919876543210\n";
    const parsed = parseCsvBuffer(Buffer.from(csv));
    assert.equal(parsed.totalRows, 1);
    assert.deepEqual(parsed.headers, ["Full Name", "Email", "Phone"]);
    assert.equal(parsed.rows[0].data.Email, "john@ex.com");
  });

  it("chunks arrays", () => {
    assert.deepEqual(chunkArray([1, 2, 3, 4, 5], 2), [
      [1, 2],
      [3, 4],
      [5],
    ]);
  });
});

describe("normalize", () => {
  it("maps crm status aliases", () => {
    assert.equal(normalizeCrmStatus("follow up"), "GOOD_LEAD_FOLLOW_UP");
    assert.equal(normalizeCrmStatus("not interested"), "BAD_LEAD");
    assert.equal(normalizeCrmStatus("won"), "SALE_DONE");
  });

  it("maps data sources", () => {
    assert.equal(normalizeDataSource("Meridian Tower"), "meridian_tower");
    assert.equal(normalizeDataSource("unknown source"), null);
  });

  it("splits phone numbers", () => {
    const split = splitCountryAndMobile("+919876543210");
    assert.equal(split.countryCode, "+91");
    assert.equal(split.mobile, "9876543210");
  });
});

describe("heuristicMapper", () => {
  it("maps facebook-like export and skips invalid rows", () => {
    const headers = [
      "created_time",
      "full_name",
      "email",
      "phone_number",
      "lead_status",
    ];
    const mapping = inferFieldMapping(headers);

    const good = mapRowHeuristically(
      {
        rowIndex: 1,
        data: {
          created_time: "2026-05-13 14:20:48",
          full_name: "John Doe",
          email: "john.doe@example.com",
          phone_number: "+919876543210",
          lead_status: "Interested",
        },
      },
      mapping
    );

    assert.equal(good.email, "john.doe@example.com");
    assert.equal(good.mobile_without_country_code, "9876543210");
    assert.equal(good.crm_status, "GOOD_LEAD_FOLLOW_UP");
    assert.equal(shouldSkipRecord(good), null);

    const bad = sanitizeCrmRecord({ name: "No Contact" });
    assert.equal(shouldSkipRecord(bad), "missing email and mobile");
  });
});