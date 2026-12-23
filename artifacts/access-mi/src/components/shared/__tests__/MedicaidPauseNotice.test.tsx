import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  MDHHS_WORK_RULES_URL,
  MedicaidPauseLine,
  MedicaidPauseNotice,
  isMedicaidPauseActive,
} from "../MedicaidPauseNotice";

// 11:59 pm June 30 and 12:01 am July 1 in Detroit (UTC-4)
const LAST_MINUTE = new Date("2027-07-01T03:59:00Z");
const FIRST_MINUTE_AFTER = new Date("2027-07-01T04:01:00Z");

describe("MedicaidPauseNotice", () => {
  it("ends the pause at midnight Michigan time, not UTC", () => {
    expect(isMedicaidPauseActive(LAST_MINUTE)).toBe(true);
    expect(isMedicaidPauseActive(FIRST_MINUTE_AFTER)).toBe(false);
  });

  it("states the protection, its limit and the state source", () => {
    render(<MedicaidPauseNotice now={LAST_MINUTE} />);
    expect(screen.getByRole("heading")).toHaveTextContent(/through June 30, 2027/);
    expect(screen.getByText(/finish every renewal/i)).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", MDHHS_WORK_RULES_URL);
  });

  it("stops promising protection once the pause is over", () => {
    render(
      <>
        <MedicaidPauseNotice now={FIRST_MINUTE_AFTER} />
        <MedicaidPauseLine now={FIRST_MINUTE_AFTER} />
      </>,
    );
    expect(screen.queryByText(/won't deny/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no one loses/i)).not.toBeInTheDocument();
  });
});
