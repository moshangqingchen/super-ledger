package com.moneylab.superledger.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.text.InputType;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;

/** Keep invalid text editable, without offering pairing secrets to autofill or saving them in view state. */
final class PairingDialog {
    private PairingDialog() {}
    interface Submit {
        void accept(String raw) throws Exception;
    }

    static AlertDialog show(Activity owner, Submit submit) {
        LinearLayout form = new LinearLayout(owner);
        int side = MobileStyle.dp(owner, 22), gap = MobileStyle.dp(owner, 10);
        form.setPadding(side, gap, side, gap);
        EditText input = new EditText(owner);
        input.setHint("粘贴电脑端的配对内容");
        input.setMinLines(3);
        input.setMaxLines(7);
        input.setSaveEnabled(false);
        input.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        input.setTextSize(15);
        input.setTextColor(MobileStyle.INK);
        input.setHintTextColor(MobileStyle.MUTED);
        input.setPadding(gap, gap, gap, gap);
        input.setBackground(MobileStyle.inputSurface(owner));
        form.addView(input, new LinearLayout.LayoutParams(-1, -2));
        AlertDialog dialog = new AlertDialog.Builder(owner).setTitle("粘贴配对内容").setView(form)
                .setNegativeButton("取消", null).setPositiveButton("连接", null).show();
        MobileStyle.styleDialog(dialog);
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            try {
                submit.accept(input.getText().toString());
                dialog.dismiss();
            } catch (Exception error) {
                input.setError(error.getMessage() == null ? "请检查配对内容" : error.getMessage());
            }
        });
        return dialog;
    }
}
