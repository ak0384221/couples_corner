"use client";

import { unpairCurrentCouple } from "@/app/actions";
import { t } from "@/lib/text";

export function UnpairForm() {
  return (
    <form
      action={unpairCurrentCouple}
      onSubmit={(event) => {
        if (!window.confirm(t.settings.unpairConfirm)) event.preventDefault();
      }}
    >
      <button className="secondary-button mt-3 w-full" type="submit">{t.settings.unpairButton}</button>
    </form>
  );
}
