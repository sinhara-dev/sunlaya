const STORAGE_KEY = "sunlaya_staff_customers";

function normalizeText(value) {
    return String(value ?? "").trim();
}

function normalizePhone(value) {
    return String(value ?? "").replace(/\D/g, "");
}

function getCustomerKey(customer) {
    const phone = normalizePhone(customer.phone);

    if (phone) {
        return `phone:${phone}`;
    }

    return [
        "name",
        normalizeText(customer.name).toLowerCase(),
        normalizeText(customer.place).toLowerCase()
    ].join(":");
}

function normalizeCustomer(customer) {
    if (!customer || typeof customer !== "object") {
        return null;
    }

    const normalized = {
        name: normalizeText(customer.name),
        phone: normalizeText(customer.phone),
        place: normalizeText(customer.place)
    };

    if (!normalized.name || !normalized.phone) {
        return null;
    }

    return normalized;
}

function readCustomers() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        if (!stored) {
            return [];
        }

        const parsed = JSON.parse(stored);

        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed
            .map(customer => ({
                ...normalizeCustomer(customer),
                updatedAt: Number(customer.updatedAt) || 0
            }))
            .filter(customer => customer.name && customer.phone);
    } catch {
        return [];
    }
}

function writeCustomers(customers) {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(customers)
        );

        return true;
    } catch (error) {
        console.warn(
            "[Bookings] Could not save staff customers.",
            error
        );

        return false;
    }
}

function mergeCustomers(existingCustomers, incomingCustomers) {
    const customerMap = new Map();

    existingCustomers.forEach(customer => {
        customerMap.set(
            getCustomerKey(customer),
            customer
        );
    });

    incomingCustomers.forEach(customer => {
        const normalized = normalizeCustomer(customer);

        if (!normalized) {
            return;
        }

        const key = getCustomerKey(normalized);
        const existing = customerMap.get(key);

        customerMap.set(key, {
            ...existing,
            ...normalized,
            updatedAt: Date.now()
        });
    });

    return [...customerMap.values()].sort(
        (first, second) => second.updatedAt - first.updatedAt
    );
}

export function getStaffCustomers() {
    return readCustomers().sort(
        (first, second) => second.updatedAt - first.updatedAt
    );
}

export function saveStaffCustomer(customer) {
    const normalized = normalizeCustomer(customer);

    if (!normalized) {
        return false;
    }

    const customers = mergeCustomers(
        readCustomers(),
        [normalized]
    );

    return writeCustomers(customers);
}

export function mergeStaffCustomersFromBookings(bookings = []) {
    if (!Array.isArray(bookings) || !bookings.length) {
        return;
    }

    const customers = bookings.map(booking => {
        const customer = booking.customer ?? {};

        return {
            name: customer.name ?? booking.customerName,
            phone: customer.phone ?? booking.customerPhone,
            place: customer.place ?? booking.customerPlace
        };
    });

    const merged = mergeCustomers(
        readCustomers(),
        customers
    );

    writeCustomers(merged);
}