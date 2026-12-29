
export function createDateSelection(onChange) {
    let selectedDate = null;

    if (onChange !== undefined && typeof onChange !== "function") {
        throw new Error("Date selection callback must be a function.");
    }

    function selectDate(date) {
        if (!date || date === selectedDate) {
            return;
        }

        selectedDate = date;

        onChange?.(selectedDate);
    }

    function getSelectedDate() {
        return selectedDate;
    }

    function clearSelection() {
        if (!selectedDate) {
            return;
        }

        selectedDate = null;

        onChange?.(null);
    }

    return {
        selectDate,
        getSelectedDate,
        clearSelection
    };
}
