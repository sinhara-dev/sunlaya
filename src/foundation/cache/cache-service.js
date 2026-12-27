
import {
    doc,
    getDoc,
    serverTimestamp,
    Timestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../firebase/firebase.js";

const CACHE_SCHEMA_VERSION = 1;
const METADATA_CACHE_DURATION = 20 * 60 * 1000;

const metadataRef = doc(db, "metadata", "cacheVersions");

const VERSION_FIELDS = {
    trainers: "trainers",
    timetable: "timetable",
    override: "override"
};

// In-memory metadata cache
let metadataCache = null;
let metadataCacheExpiresAt = 0;

// Prevent multiple simultaneous metadata requests.
let metadataRequest = null;

function getStorageKey(entity) {
    return `sunlaya:cache:${entity}`;
}

function readLocalCache(entity) {
    try {
        const cached = localStorage.getItem(getStorageKey(entity));

        if (!cached) {
            return null;
        }

        const parsed = JSON.parse(cached, (key, value) => {
            if (value?.type === "firestore/timestamp/1.0") {
                return Timestamp.fromJSON(value);
            }

            return value;
        });

        if (
            parsed.schemaVersion !== CACHE_SCHEMA_VERSION ||
            typeof parsed.version !== "number" ||
            !("data" in parsed)
        ) {
            return null;
        }

        return parsed;
    } catch {
        return null;
    }
}

function writeLocalCache(entity, version, data) {
    try {
        localStorage.setItem(
            getStorageKey(entity),
            JSON.stringify({
                version,
                schemaVersion: CACHE_SCHEMA_VERSION,
                cachedAt: Date.now(),
                data
            })
        );
    } catch (error) {
        console.warn("Unable to save local cache:", error);
    }
}

async function fetchMetadataVersions() {
    const snapshot = await getDoc(metadataRef);

    if (!snapshot.exists()) {
        throw new Error("Cache version metadata is not initialized.");
    }

    const data = snapshot.data();
    const versions = {};

    for (const [entity, field] of Object.entries(VERSION_FIELDS)) {
        const version = data[field];

        if (!Number.isInteger(version) || version < 1) {
            throw new Error(`Invalid cache version for ${entity}.`);
        }

        versions[entity] = version;
    }

    metadataCache = versions;
    metadataCacheExpiresAt = Date.now() + METADATA_CACHE_DURATION;

    return versions;
}

async function getMetadataVersions() {
    if (
        metadataCache &&
        Date.now() < metadataCacheExpiresAt
    ) {
        console.log("[METADATA]: IN MEMORY");
        return metadataCache;
    }

    console.log("[METADATA]: EXPIRED");

    // Reuse an ongoing request instead of issuing duplicate reads.
    if (!metadataRequest) {
        metadataRequest = fetchMetadataVersions().finally(() => {
            metadataRequest = null;
        });
    }

    return metadataRequest;
}

export async function getCachedData(entity, fetchData) {
    if (!VERSION_FIELDS[entity]) {
        throw new Error(`Unsupported cache entity: ${entity}`);
    }

    const versions = await getMetadataVersions();
    const remoteVersion = versions[entity];

    const cached = readLocalCache(entity);

    if (cached && cached.version === remoteVersion) {
        console.log(`[CACHE HIT]: ${entity}`);
        return cached.data;
    }

    console.log(`[CACHE MISS]: ${entity}`);

    const freshData = await fetchData();

    writeLocalCache(entity, remoteVersion, freshData);

    return freshData;
}

// Must be called inside a Firestore transaction.
// Read the version before performing any transaction writes.
export async function incrementCacheVersion(transaction, entity) {
    const versionField = VERSION_FIELDS[entity];

    if (!versionField) {
        throw new Error(`Unsupported cache entity: ${entity}`);
    }

    const snapshot = await transaction.get(metadataRef);

    if (!snapshot.exists()) {
        throw new Error("Cache version metadata is not initialized.");
    }

    const currentVersion = snapshot.data()[versionField];

    if (!Number.isInteger(currentVersion) || currentVersion < 1) {
        throw new Error(`Invalid cache version for ${entity}.`);
    }

    transaction.set(
        metadataRef,
        {
            [versionField]: currentVersion + 1,
            updatedAt: serverTimestamp()
        },
        { merge: true }
    );

    // Invalidate metadata cache immediately.
    metadataCache = null;
    metadataCacheExpiresAt = 0;
}

