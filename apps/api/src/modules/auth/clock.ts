/** The time source of the auth module, so tests can move past the 10 s race grace without waiting. */
export class Clock {
  now(): Date {
    return new Date();
  }
}
