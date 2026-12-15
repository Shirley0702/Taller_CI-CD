// El laboratorio exige este punto de entrada bajo backend/test.
// La suite se mantiene junto al módulo de autenticación para reutilizar los
// mismos tipos y entidades sin duplicar los ocho escenarios HTTP.
import '../src/auth/auth.http.integration.spec';
