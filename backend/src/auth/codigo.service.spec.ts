import { ConfigService } from '@nestjs/config';
import { CodigoService } from './codigo.service';

describe('CodigoService', () => {
  const getOrThrowMock = jest
    .fn()
    .mockReturnValue('pepper-seguro-para-pruebas');
  const configService = {
    getOrThrow: getOrThrowMock,
  } as unknown as ConfigService;
  let service: CodigoService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CodigoService(configService);
  });

  it('OTP01: genera un código de seis dígitos y un HMAC SHA-256', () => {
    const resultado = service.generar();

    expect(resultado.codigo).toMatch(/^\d{6}$/);
    expect(resultado.resumen).toMatch(/^[a-f0-9]{64}$/);
  });

  it('OTP02: valida el código original mediante comparación segura', () => {
    const { codigo, resumen } = service.generar();

    expect(service.validar(codigo, resumen)).toBe(true);
  });

  it('OTP03: rechaza un código incorrecto', () => {
    const { resumen } = service.generar();

    expect(service.validar('999999', resumen)).toBe(false);
  });

  it('OTP04: rechaza formatos inválidos sin intentar compararlos', () => {
    expect(service.validar('12345', 'abc')).toBe(false);
    expect(service.validar('abcdef', '0'.repeat(64))).toBe(false);
  });

  it('OTP05: utiliza el pepper configurado para producir el resumen', () => {
    service.generar();

    expect(getOrThrowMock).toHaveBeenCalledWith('OTP_PEPPER');
  });
});
