import { OFFICE_INFO, type FlightSchedule } from '../data/pilgrimageData';
import { calculateSeatSurcharge, formatPkr } from '../utils/pilgrimageLogic';

interface SeatMapSelectorProps {
  flight: FlightSchedule;
  passengersCount: number;
  selectedSeats: string[];
  onChangeSeats: (seats: string[]) => void;
  compact?: boolean;
}

const COLUMNS_LEFT = ['A', 'B', 'C'] as const;
const COLUMNS_RIGHT = ['D', 'E', 'F'] as const;

export function SeatMapSelector({
  flight,
  passengersCount,
  selectedSeats,
  onChangeSeats,
  compact = false,
}: SeatMapSelectorProps) {
  const occupiedSet = new Set((flight.occupiedSeats || []).map((s) => s.toUpperCase()));
  const totalRows = compact ? 10 : 14;
  const rows = Array.from({ length: totalRows }, (_, i) => i + 1);

  const toggleSeat = (seatCode: string) => {
    if (occupiedSet.has(seatCode)) return;
    if (selectedSeats.includes(seatCode)) {
      onChangeSeats(selectedSeats.filter((s) => s !== seatCode));
      return;
    }
    if (selectedSeats.length >= passengersCount) {
      // Replace earliest selected seat cleanly so the user doesn't feel stuck
      onChangeSeats([...selectedSeats.slice(1), seatCode]);
      return;
    }
    onChangeSeats([...selectedSeats, seatCode]);
  };

  const surcharge = calculateSeatSurcharge(selectedSeats);

  return (
    <div
      data-testid="seat-map-selector"
      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
            Interactive Aircraft Cabin Seat Map
          </span>
          <h4 className="text-sm sm:text-base font-bold text-slate-900">
            {flight.airline} {flight.flightNo} · Select up to {passengersCount} seat(s)
          </h4>
        </div>
        <div className="text-xs font-semibold text-slate-700 tabular-nums">
          Selected:{' '}
          <span className="text-secondary font-bold">
            {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Auto-Assign'}
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 border-b border-slate-200 pb-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-white border border-slate-300 inline-block" />
          Standard Seat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-amber-50 border border-amber-400 inline-block" />
          Extra Legroom (Rows 1–4 · +PKR 4,500)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-secondary inline-block" />
          Your Selection
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-slate-300 inline-block" />
          Occupied
        </span>
      </div>

      {/* Fuselage Seat Matrix */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[300px] max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col gap-1.5">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center pb-1 border-b border-slate-100">
            Cockpit / Forward Cabin
          </div>

          <div className="grid grid-cols-7 gap-1 text-[10px] font-bold text-slate-400 text-center py-1">
            <span>A</span>
            <span>B</span>
            <span>C</span>
            <span></span>
            <span>D</span>
            <span>E</span>
            <span>F</span>
          </div>

          {rows.map((row) => {
            const isPreferredRow = row <= 4;
            return (
              <div key={row} className="grid grid-cols-7 gap-1 items-center">
                {COLUMNS_LEFT.map((col) => {
                  const code = `${row}${col}`;
                  const isOccupied = occupiedSet.has(code);
                  const isSelected = selectedSeats.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={isOccupied}
                      onClick={() => toggleSeat(code)}
                      aria-label={`Seat ${code}${isOccupied ? ' occupied' : isSelected ? ' selected' : isPreferredRow ? ' extra legroom' : ''}`}
                      className={`h-8 rounded-lg text-[11px] font-bold tabular-nums transition-all cursor-pointer disabled:cursor-not-allowed ${
                        isOccupied
                          ? 'bg-slate-200 text-slate-400 line-through'
                          : isSelected
                            ? 'bg-secondary text-white shadow-sm ring-2 ring-secondary/30'
                            : isPreferredRow
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-50 hover:bg-emerald-50 text-slate-800 border border-slate-200 hover:border-secondary'
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}

                <div className="text-[10px] font-bold text-slate-400 text-center tabular-nums">
                  {row}
                </div>

                {COLUMNS_RIGHT.map((col) => {
                  const code = `${row}${col}`;
                  const isOccupied = occupiedSet.has(code);
                  const isSelected = selectedSeats.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={isOccupied}
                      onClick={() => toggleSeat(code)}
                      aria-label={`Seat ${code}${isOccupied ? ' occupied' : isSelected ? ' selected' : isPreferredRow ? ' extra legroom' : ''}`}
                      className={`h-8 rounded-lg text-[11px] font-bold tabular-nums transition-all cursor-pointer disabled:cursor-not-allowed ${
                        isOccupied
                          ? 'bg-slate-200 text-slate-400 line-through'
                          : isSelected
                            ? 'bg-secondary text-white shadow-sm ring-2 ring-secondary/30'
                            : isPreferredRow
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-50 hover:bg-emerald-50 text-slate-800 border border-slate-200 hover:border-secondary'
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs pt-1">
        <span className="text-slate-600">
          {flight.pnrBatchCode ? `PNR Block: ${flight.pnrBatchCode}` : 'Company Group Inventory'} ·{' '}
          {flight.availableSeats ?? 18} seats remaining
        </span>
        <span className="font-bold text-slate-900 tabular-nums">
          Seat Upgrade Fee: <span className="text-secondary">{formatPkr(surcharge)}</span>
        </span>
      </div>

      {selectedSeats.length > 0 && (
        <div className="flex items-center justify-between text-xs bg-white border border-slate-200 rounded-xl px-3.5 py-2">
          <span className="text-slate-700">
            Locked Seat(s): <strong>{selectedSeats.join(', ')}</strong>
          </span>
          <a
            href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
              `Salam Chal Madina, please hold seats ${selectedSeats.join(', ')} on ${flight.airline} ${flight.flightNo} (${flight.fromCode}->${flight.toCode}).`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-secondary font-semibold hover:underline"
          >
            Confirm via WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
