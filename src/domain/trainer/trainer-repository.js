
import {
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../foundation/firebase/firebase.js";

import {
    getCachedData
} from "../../foundation/cache/cache-service.js";

async function fetchTrainers() {
    const snapshot = await getDocs(
        collection(db, "trainers")
    );

    return snapshot.docs.map(document => ({
        id: document.id,
        ...document.data()
    }));
}

export async function getTrainers() {
    return getCachedData("trainers", fetchTrainers);
}

export async function getActiveTrainers() {
    const trainers = await getTrainers();

    return trainers
        .filter(trainer => trainer.status === "ACTIVE")
        .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getTrainerById(trainerId) {
    const trainers = await getTrainers();

    return trainers.find(trainer => trainer.id === trainerId) ?? null;
}
