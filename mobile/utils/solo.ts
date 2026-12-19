/**
 * Solo sign-up: people who don't train at a partner gym join one shared
 * "Solo league". On this device we remember the choice by storing this
 * marker as the picked location (the server hides the league from gym lists).
 */
export const SOLO_LOCATION = "Solo";

export const isSoloLocation = (location: string | null | undefined) => location === SOLO_LOCATION;
