import { DEFAULT_FILE_PICKER_TIMEOUT } from "@/constants/constants";
import { createFileUpload } from "../create-file-upload";

// Let the rAF that opens the picker run.
const flushFrames = () => jest.advanceTimersByTime(20);

function getHiddenInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(
    '[data-testid="hidden-file-input"]',
  );
  if (!input) throw new Error("hidden file input was not appended");
  return input;
}

function selectFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, "files", { value: files, configurable: true });
  input.dispatchEvent(new Event("change"));
}

describe("createFileUpload", () => {
  let hasFocus: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    // The document is unfocused while the native picker is open.
    hasFocus = jest.spyOn(document, "hasFocus").mockReturnValue(false);
  });

  afterEach(() => {
    hasFocus.mockRestore();
    jest.useRealTimers();
  });

  it("resolves with the selected files and removes the input", async () => {
    const files = [new File(["x"], "a.txt")];
    const promise = createFileUpload();

    flushFrames();
    selectFiles(getHiddenInput(), files);

    await expect(promise).resolves.toEqual(files);
    expect(
      document.querySelector('[data-testid="hidden-file-input"]'),
    ).toBeNull();
  });

  it("keeps listening when the picker stays open past the timeout", async () => {
    const files = [new File(["x"], "a.txt")];
    const promise = createFileUpload();
    const onSettled = jest.fn();
    promise.then(onSettled, onSettled);

    flushFrames();
    jest.advanceTimersByTime(DEFAULT_FILE_PICKER_TIMEOUT * 3);
    // Let a premature resolution settle before asserting on it.
    await Promise.resolve();

    expect(onSettled).not.toHaveBeenCalled();
    expect(getHiddenInput()).toBeInTheDocument();

    selectFiles(getHiddenInput(), files);

    await expect(promise).resolves.toEqual(files);
  });

  it("resolves empty when the timeout fires with the document focused", async () => {
    const promise = createFileUpload();

    flushFrames();
    hasFocus.mockReturnValue(true);
    jest.advanceTimersByTime(DEFAULT_FILE_PICKER_TIMEOUT);

    await expect(promise).resolves.toEqual([]);
    expect(
      document.querySelector('[data-testid="hidden-file-input"]'),
    ).toBeNull();
  });

  it("resolves empty when the document regains focus without a selection", async () => {
    const promise = createFileUpload();

    flushFrames();
    document.dispatchEvent(new Event("focus"));
    jest.advanceTimersByTime(100);

    await expect(promise).resolves.toEqual([]);
  });

  it("rejects when a folder holds more files than supported", async () => {
    const files = Array.from(
      { length: 1001 },
      (_, index) => new File(["x"], `file-${index}.txt`),
    );
    const promise = createFileUpload({ multiple: true, webkitdirectory: true });

    flushFrames();
    selectFiles(getHiddenInput(), files);

    await expect(promise).rejects.toThrow("Too many files detected (1001)");
  });
});
