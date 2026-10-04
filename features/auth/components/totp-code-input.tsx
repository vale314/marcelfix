"use client";

import {
  type ClipboardEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from "react";

const CODE_LENGTH = 6;

type TotpCodeInputProps = {
  disabled?: boolean;
  onCodeChange: (code: string) => void;
};

export function TotpCodeInput({
  disabled = false,
  onCodeChange,
}: TotpCodeInputProps) {
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function updateDigits(nextDigits: string[]) {
    setDigits(nextDigits);
    onCodeChange(nextDigits.join(""));
  }

  function handleChange(index: number, rawValue: string) {
    const numbers = rawValue.replace(/\D/g, "");

    if (!numbers) {
      const nextDigits = [...digits];
      nextDigits[index] = "";
      updateDigits(nextDigits);
      return;
    }

    const nextDigits = [...digits];
    let currentIndex = index;

    for (const number of numbers) {
      if (currentIndex >= CODE_LENGTH) break;

      nextDigits[currentIndex] = number;
      currentIndex += 1;
    }

    updateDigits(nextDigits);

    inputRefs.current[Math.min(currentIndex, CODE_LENGTH - 1)]?.focus();
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) {
    if (event.key === "Backspace") {
      event.preventDefault();

      const nextDigits = [...digits];

      if (nextDigits[index]) {
        nextDigits[index] = "";
      } else if (index > 0) {
        nextDigits[index - 1] = "";
        inputRefs.current[index - 1]?.focus();
      }

      updateDigits(nextDigits);
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();

    const pastedCode = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH);

    if (!pastedCode) return;

    const nextDigits = Array(CODE_LENGTH).fill("");

    pastedCode.split("").forEach((digit, index) => {
      nextDigits[index] = digit;
    });

    updateDigits(nextDigits);
    inputRefs.current[Math.min(pastedCode.length, CODE_LENGTH) - 1]?.focus();
  }

  return (
    <div
      role="group"
      aria-label="Código de autenticación de seis dígitos"
      className="flex gap-2 sm:gap-3"
      onPaste={handlePaste}
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputRefs.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={CODE_LENGTH}
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Dígito ${index + 1} de ${CODE_LENGTH}`}
          value={digit}
          disabled={disabled}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          onFocus={(event) => event.currentTarget.select()}
          className="h-12 w-11 rounded-lg border border-[var(--border)] bg-white text-center text-xl font-semibold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      ))}
    </div>
  );
}
