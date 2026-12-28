import "server-only";

/**
 * Per ora si entra solo con Google. Il codice via email resta pronto: si riaccende
 * con EMAIL_SIGN_IN=1, e lo usano i test, che da Google non possono passare.
 */
export const emailSignInEnabled = () => process.env.EMAIL_SIGN_IN === "1";
