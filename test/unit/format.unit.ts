import { describe, expect, it } from "vitest";
import { formatDate, getInitials } from "@/lib/format";

describe("formatDate", () => {
  it("formats an ISO timestamp as a short date", () => {
    expect(formatDate("2026-09-14T00:00:00.000Z")).toBe("Sep 14, 2026");
  });

  it("formats in UTC regardless of the time of day", () => {
    expect(formatDate("2026-01-01T23:30:00.000Z")).toBe("Jan 1, 2026");
    expect(formatDate("2026-01-01T00:30:00.000Z")).toBe("Jan 1, 2026");
  });

  it("returns a dash for an invalid date", () => {
    expect(formatDate("not-a-date")).toBe("—");
  });
});

describe("getInitials", () => {
  it("uses the first and last name initials", () => {
    expect(getInitials("Nyaina Nathan")).toBe("NN");
  });

  it("uses a single name initial", () => {
    expect(getInitials("Ada")).toBe("A");
  });

  it("ignores surrounding and repeated whitespace", () => {
    expect(getInitials("  Nyaina   Nathan  ")).toBe("NN");
    expect(getInitials("Ada Lovelace King")).toBe("AK");
  });

  it("falls back when no name is available", () => {
    expect(getInitials(null)).toBe("??");
    expect(getInitials(undefined)).toBe("??");
    expect(getInitials("   ")).toBe("??");
  });
});
