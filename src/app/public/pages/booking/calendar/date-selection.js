export function createDateSelection() {
    let selectedDate = null;

    function selectDate(date) {
        if (!date) {
            return;
        }

        selectedDate = date;
    }

    function getSelectedDate() {
        return selectedDate;
    }

    function clearSelection() {
        selectedDate = null;
    }

    return {
        selectDate,
        getSelectedDate,
        clearSelection
    };
}