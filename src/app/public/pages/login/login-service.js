
import {
    doc,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../../../../foundation/firebase/firebase.js";
import { getCurrentUser } from "../../../../foundation/auth/auth.js";

export async function requestStaffAccess() {
    const user = getCurrentUser();

    if (!user) {
        throw new Error("Please sign in with Google again.");
    }

    const userRef = doc(db, "users", user.uid);

    return runTransaction(db, async transaction => {
        const snapshot = await transaction.get(userRef);

        if (!snapshot.exists()) {
            transaction.set(userRef, {
                name: user.displayName || "",
                email: user.email || "",
                photoUrl: user.photoURL || "",

                role: "STAFF",
                status: "PENDING",

                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            return {
                status: "REQUEST_SUBMITTED"
            };
        }

        const userData = snapshot.data();

        if (userData.status === "PENDING") {
            return {
                status: "ALREADY_PENDING"
            };
        }

        if (userData.status === "REJECTED") {
            transaction.update(userRef, {
                status: "PENDING",
                updatedAt: serverTimestamp()
            });

            return {
                status: "REQUEST_SUBMITTED"
            };
        }

        if (
            userData.status === "ACTIVE" &&
            ["ADMIN", "STAFF"].includes(userData.role)
        ) {
            return {
                status: "ALREADY_ACTIVE"
            };
        }

        if (userData.status === "INACTIVE") {
            return {
                status: "INACTIVE"
            };
        }

        throw new Error(
            "Your account has an unexpected status. Please contact the administrator."
        );
    });
}
