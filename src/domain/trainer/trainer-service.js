
import {
    getActiveTrainers,
    getTrainerById
} from "./trainer-repository.js";

export async function getAvailableTrainers() {
    return getActiveTrainers();
}

export async function validateActiveTrainer(trainerId) {
    if (typeof trainerId !== "string" || !trainerId.trim()) {
        throw new Error("A trainer must be assigned.");
    }

    const trainer = await getTrainerById(trainerId.trim());

    if (!trainer) {
        throw new Error("The selected trainer does not exist.");
    }

    if (trainer.status !== "ACTIVE") {
        throw new Error("The selected trainer is not active.");
    }

    return trainer;
}
