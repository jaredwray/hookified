// biome-ignore-all lint/suspicious/noExplicitAny: this is for event emitter compatibility
import type {
	EventEmitterOptions,
	EventListener,
	IEventEmitter,
	Logger,
} from "./types.js";

export type { EventEmitterOptions, EventListener, IEventEmitter };

const ERROR_EVENT = "error";

// A logger with printf-style format reads a percent sign as the start of a
// format specifier only before these characters. Digits and a period can come
// between the percent sign and the specifier.
const FORMAT_SPECIFIER = /%(?=[\d.]*[sdifjoOc%])/g;

// Control characters (Cc), the line separator (Zl), and the paragraph
// separator (Zp). A text logger writes each of these as it is.
const CONTROL_CHARACTER = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

const CONTROL_ESCAPES = new Map([
	["\n", "\\n"],
	["\r", "\\r"],
	["\t", "\\t"],
]);

function escapeControlCharacter(character: string): string {
	const code = character.charCodeAt(0).toString(16);
	return CONTROL_ESCAPES.get(character) ?? `\\u${code.padStart(4, "0")}`;
}

/**
 * Makes text safe as the first argument of a logger. Event data must not
 * change the structure of a log record. The function escapes each percent sign
 * that starts a format specifier. It writes each control character and each
 * line separator as an escape sequence.
 * @param {string} value - The text from the event data
 * @returns {string} The text for the logger
 */
function toLogMessage(value: string): string {
	const text = value.replace(FORMAT_SPECIFIER, "%%");
	return text.replace(CONTROL_CHARACTER, escapeControlCharacter);
}

export class Eventified implements IEventEmitter {
	private readonly _eventListeners: Map<
		string | symbol,
		EventListener | EventListener[]
	>;
	private _maxListeners: number;
	private _eventLogger?: Logger;
	private _throwOnEmitError = false;
	private _throwOnEmptyListeners = true;

	constructor(options?: EventEmitterOptions) {
		this._eventListeners = new Map<
			string | symbol,
			EventListener | EventListener[]
		>();
		this._maxListeners = 0; // Default is 0 (unlimited)

		this._eventLogger = options?.eventLogger;

		if (options?.throwOnEmitError !== undefined) {
			this._throwOnEmitError = options.throwOnEmitError;
		}

		if (options?.throwOnEmptyListeners !== undefined) {
			this._throwOnEmptyListeners = options.throwOnEmptyListeners;
		}
	}

	/**
	 * Gets the event logger
	 * @returns {Logger}
	 */
	public get eventLogger(): Logger | undefined {
		return this._eventLogger;
	}

	/**
	 * Sets the event logger
	 * @param {Logger} eventLogger
	 */
	public set eventLogger(eventLogger: Logger | undefined) {
		this._eventLogger = eventLogger;
	}

	/**
	 * Gets whether an error should be thrown when emitting 'error' event, even if there are listeners. Listeners are still called first. Default is false.
	 * @returns {boolean}
	 */
	public get throwOnEmitError(): boolean {
		return this._throwOnEmitError;
	}

	/**
	 * Sets whether an error should be thrown when emitting 'error' event, even if there are listeners. Listeners are still called first. Default is false.
	 * @param {boolean} value
	 */
	public set throwOnEmitError(value: boolean) {
		this._throwOnEmitError = value;
	}

	/**
	 * Gets whether an error should be thrown when emitting 'error' event with no listeners. Default is true.
	 * @returns {boolean}
	 */
	public get throwOnEmptyListeners(): boolean {
		return this._throwOnEmptyListeners;
	}

	/**
	 * Sets whether an error should be thrown when emitting 'error' event with no listeners. Default is true.
	 * @param {boolean} value
	 */
	public set throwOnEmptyListeners(value: boolean) {
		this._throwOnEmptyListeners = value;
	}

	/**
	 * Adds a handler function for a specific event that will run only once
	 * @param {string | symbol} eventName
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public once(
		eventName: string | symbol,
		listener: EventListener,
	): IEventEmitter {
		const onceListener: EventListener = (...arguments_: any[]) => {
			this.off(eventName as string, onceListener);
			listener(...arguments_);
		};

		// Keep a reference to the original listener so that off()/removeListener()
		// can remove the once wrapper when called with the original reference.
		(onceListener as any)._originalListener = listener;

		this.on(eventName as string, onceListener);
		return this;
	}

	/**
	 * Gets the number of listeners for a specific event. If no event is provided, it returns the total number of listeners
	 * @param {string} eventName The event name. Not required
	 * @returns {number} The number of listeners
	 */
	public listenerCount(eventName?: string | symbol): number {
		if (eventName === undefined) {
			let count = 0;
			for (const entry of this._eventListeners.values()) {
				count += typeof entry === "function" ? 1 : entry.length;
			}

			return count;
		}

		const entry = this._eventListeners.get(eventName);
		if (entry === undefined) {
			return 0;
		}

		return typeof entry === "function" ? 1 : entry.length;
	}

	/**
	 * Gets an array of event names
	 * @returns {Array<string | symbol>} An array of event names
	 */
	public eventNames(): Array<string | symbol> {
		return [...this._eventListeners.keys()];
	}

	/**
	 * Gets an array of listeners for a specific event. If no event is provided, it returns all listeners
	 * @param {string} [event] (Optional) The event name
	 * @returns {EventListener[]} An array of listeners
	 */
	public rawListeners(event?: string | symbol): EventListener[] {
		if (event === undefined) {
			return this.getAllListeners();
		}

		const entry = this._eventListeners.get(event);
		if (entry === undefined) {
			return [];
		}

		return typeof entry === "function" ? [entry] : entry;
	}

	/**
	 * Prepends a listener to the beginning of the listeners array for the specified event
	 * @param {string | symbol} eventName
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public prependListener(
		eventName: string | symbol,
		listener: EventListener,
	): IEventEmitter {
		const existing = this._eventListeners.get(eventName);

		if (existing === undefined) {
			this._eventListeners.set(eventName, listener);
		} else if (typeof existing === "function") {
			this._eventListeners.set(eventName, [listener, existing]);
		} else {
			existing.unshift(listener);
		}

		return this;
	}

	/**
	 * Prepends a one-time listener to the beginning of the listeners array for the specified event
	 * @param {string | symbol} eventName
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public prependOnceListener(
		eventName: string | symbol,
		listener: EventListener,
	): IEventEmitter {
		const onceListener: EventListener = (...arguments_: any[]) => {
			this.off(eventName as string, onceListener);
			listener(...arguments_);
		};

		// Keep a reference to the original listener so that off()/removeListener()
		// can remove the once wrapper when called with the original reference.
		(onceListener as any)._originalListener = listener;

		this.prependListener(eventName as string, onceListener);
		return this;
	}

	/**
	 * Gets the maximum number of listeners that can be added for a single event
	 * @returns {number} The maximum number of listeners
	 */
	public maxListeners(): number {
		return this._maxListeners;
	}

	/**
	 * Adds a listener for a specific event. It is an alias for the on() method
	 * @param {string | symbol} event
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public addListener(
		event: string | symbol,
		listener: EventListener,
	): IEventEmitter {
		this.on(event, listener);
		return this;
	}

	/**
	 * Adds a listener for a specific event
	 * @param {string | symbol} event
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public on(event: string | symbol, listener: EventListener): IEventEmitter {
		const existing = this._eventListeners.get(event);

		if (existing === undefined) {
			this._eventListeners.set(event, listener);
			return this;
		}

		if (typeof existing === "function") {
			const arr = [existing, listener];
			this._eventListeners.set(event, arr);
			if (this._maxListeners > 0 && arr.length > this._maxListeners) {
				console.warn(
					`MaxListenersExceededWarning: Possible event memory leak detected. ${arr.length} ${String(event)} listeners added. Use setMaxListeners() to increase limit.`,
				);
			}
		} else {
			existing.push(listener);
			if (this._maxListeners > 0 && existing.length > this._maxListeners) {
				console.warn(
					`MaxListenersExceededWarning: Possible event memory leak detected. ${existing.length} ${String(event)} listeners added. Use setMaxListeners() to increase limit.`,
				);
			}
		}

		return this;
	}

	/**
	 * Removes a listener for a specific event. It is an alias for the off() method
	 * @param {string | symbol} event
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public removeListener(event: string, listener: EventListener): IEventEmitter {
		this.off(event, listener);
		return this;
	}

	/**
	 * Determines whether a stored listener matches the listener provided to off().
	 * A match occurs when the references are identical, or when the stored listener
	 * is a once-wrapper whose original listener equals the provided reference.
	 * @param {EventListener} stored - the listener currently stored
	 * @param {EventListener} target - the listener passed to off()
	 * @returns {boolean} true if the stored listener should be removed
	 */
	private matchesListener(
		stored: EventListener,
		target: EventListener,
	): boolean {
		if (stored === target) {
			return true;
		}

		// Only treat this as a once-wrapper match when an original listener was
		// actually recorded. Without this guard, calling off() with an undefined
		// target would match any normal listener (whose _originalListener is also
		// undefined) and remove it.
		const original = (stored as any)._originalListener;
		return original !== undefined && original === target;
	}

	/**
	 * Removes a listener for a specific event
	 * @param {string | symbol} event
	 * @param {EventListener} listener
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public off(event: string | symbol, listener: EventListener): IEventEmitter {
		const entry = this._eventListeners.get(event);
		if (entry === undefined) {
			return this;
		}

		if (typeof entry === "function") {
			if (this.matchesListener(entry, listener)) {
				this._eventListeners.delete(event);
			}

			return this;
		}

		// Prefer an exact reference match before falling back to once-wrapper
		// matching, so a normal listener is never left behind when an identical
		// once-wrapper happens to precede it in the array.
		let index = entry.indexOf(listener);
		if (index === -1) {
			index = entry.findIndex((stored) =>
				this.matchesListener(stored, listener),
			);
		}

		if (index !== -1) {
			if (entry.length === 2) {
				this._eventListeners.set(event, entry[1 - index]);
				/* v8 ignore start -- @preserve: single-element arrays are stored as functions */
			} else if (entry.length === 1) {
				this._eventListeners.delete(event);
				/* v8 ignore stop */
			} else {
				entry.splice(index, 1);
			}
		}

		return this;
	}

	/**
	 * Calls all listeners for a specific event
	 * @param {string | symbol} event
	 * @param arguments_ The arguments to pass to the listeners
	 * @returns {boolean} Returns true if the event had listeners, false otherwise
	 */
	public emit(event: string | symbol, ...arguments_: any[]): boolean {
		let result = false;
		const entry = this._eventListeners.get(event);
		const argumentLength = arguments_.length;

		if (entry !== undefined) {
			if (typeof entry === "function") {
				if (argumentLength === 1) {
					entry(arguments_[0]);
				} else if (argumentLength === 2) {
					entry(arguments_[0], arguments_[1]);
				} else {
					entry(...arguments_);
				}
			} else {
				// Iterate a snapshot so listeners removed (or added) during the
				// emit — e.g. a once wrapper removing itself, or a listener calling
				// off() — cannot corrupt the in-flight iteration. This matches
				// Node's EventEmitter behavior. The single-listener fast path above
				// needs no copy since it cannot be mid-iteration mutated.
				const listeners = entry.slice();
				const len = listeners.length;
				for (let i = 0; i < len; i++) {
					if (argumentLength === 1) {
						listeners[i](arguments_[0]);
					} else if (argumentLength === 2) {
						listeners[i](arguments_[0], arguments_[1]);
					} else {
						listeners[i](...arguments_);
					}
				}
			}

			result = true;
		}

		// send it to the logger
		if (this._eventLogger) {
			this.sendToEventLogger(event, arguments_);
		}

		// throwOnEmitError throws even after listeners have handled the error,
		// while throwOnEmptyListeners only throws when there were no listeners.
		if (
			event === ERROR_EVENT &&
			(this._throwOnEmitError || (!result && this._throwOnEmptyListeners))
		) {
			const error =
				arguments_[0] instanceof Error
					? arguments_[0]
					: new Error(`${arguments_[0]}`);

			throw error;
		}

		return result;
	}

	/**
	 * Gets all listeners for a specific event. If no event is provided, it returns all listeners
	 * @param {string} [event] (Optional) The event name
	 * @returns {EventListener[]} An array of listeners
	 */
	public listeners(event: string | symbol): EventListener[] {
		const entry = this._eventListeners.get(event);
		if (entry === undefined) {
			return [];
		}

		return typeof entry === "function" ? [entry] : entry;
	}

	/**
	 * Removes all listeners for a specific event. If no event is provided, it removes all listeners
	 * @param {string} [event] (Optional) The event name
	 * @returns {IEventEmitter} returns the instance of the class for chaining
	 */
	public removeAllListeners(event?: string | symbol): IEventEmitter {
		if (event !== undefined) {
			this._eventListeners.delete(event);
		} else {
			this._eventListeners.clear();
		}

		return this;
	}

	/**
	 * Sets the maximum number of listeners that can be added for a single event
	 * @param {number} n The maximum number of listeners
	 * @returns {void}
	 */
	public setMaxListeners(n: number): void {
		this._maxListeners = Math.max(n, 0);
	}

	/**
	 * Gets all listeners
	 * @returns {EventListener[]} An array of listeners
	 */
	public getAllListeners(): EventListener[] {
		const result: EventListener[] = [];
		for (const entry of this._eventListeners.values()) {
			if (typeof entry === "function") {
				result.push(entry);
			} else {
				for (let i = 0; i < entry.length; i++) {
					result.push(entry[i]);
				}
			}
		}

		return result;
	}

	/**
	 * Sends a log message using the configured logger based on the event name
	 * @param {string | symbol} eventName - The event name that determines the log level
	 * @param {unknown} data - The data to log
	 */
	private sendToEventLogger(eventName: string | symbol, data: any): void {
		/* v8 ignore next 3 -- @preserve: guarded by caller */
		if (!this._eventLogger) {
			return;
		}

		let message: string;
		/* v8 ignore next -- @preserve */
		if (typeof data === "string") {
			message = data;
		} else if (
			Array.isArray(data) &&
			data.length > 0 &&
			data[0] instanceof Error
		) {
			message = data[0].message;
			/* v8 ignore next -- @preserve */
		} else if (data instanceof Error) {
			message = data.message;
		} else if (
			Array.isArray(data) &&
			data.length > 0 &&
			typeof data[0]?.message === "string"
		) {
			message = data[0].message;
		} else {
			message = JSON.stringify(data);
		}

		// The context has the data with no change.
		message = toLogMessage(message);

		switch (eventName) {
			case "error": {
				this._eventLogger.error?.(message, { event: eventName, data });
				break;
			}

			case "warn": {
				this._eventLogger.warn?.(message, { event: eventName, data });
				break;
			}

			case "trace": {
				this._eventLogger.trace?.(message, { event: eventName, data });
				break;
			}

			case "debug": {
				this._eventLogger.debug?.(message, { event: eventName, data });
				break;
			}

			case "fatal": {
				this._eventLogger.fatal?.(message, { event: eventName, data });
				break;
			}

			default: {
				this._eventLogger.info?.(message, { event: eventName, data });
				break;
			}
		}
	}
}
