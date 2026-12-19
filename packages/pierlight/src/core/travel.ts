/**
 * Distance travelled at a rate that can change while it runs. Integrating the rate, instead of
 * multiplying it by time, keeps motion smooth when speed glides to a new value. A jump in time
 * (the first frame, renderAt, coming back from a pause) is not integrated: the distance is
 * worked out from scratch as if the rate had always been the current one, so any moment can be
 * reproduced exactly.
 */
export class Travel {
  #time = NaN;
  #distance = 0;

  advance(time: number, rate: number): number {
    const dt = time - this.#time;
    this.#distance = dt >= 0 && dt <= 250 ? this.#distance + dt * rate : time * rate;
    this.#time = time;
    return this.#distance;
  }
}
