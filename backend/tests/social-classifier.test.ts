import { describe, expect, it } from 'vitest';
import {
  classifySocialMessage,
  hasCommercialGreeting
} from '../src/services/social-classifier.js';

describe('classifySocialMessage (F1)', () => {
  it.each([
    ['Hola', 'greeting'],
    ['hola', 'greeting'],
    ['HOLA', 'greeting'],
    ['¡Hola!', 'greeting'],
    ['Hola 👋', 'greeting'],
    ['Buenos días', 'greeting'],
    ['Buenas tardes', 'greeting'],
    ['Buenas noches', 'greeting'],
    ['Hey', 'greeting'],
    ['Saludos', 'greeting'],
    ['¿Qué tal?', 'greeting'],
    ['Hello', 'greeting'],
    ['Hi', 'greeting']
  ])('clasifica «%s» como %s', (message, expected) => {
    expect(classifySocialMessage(message)).toBe(expected);
  });

  it.each([
    ['Gracias', 'thanks'],
    ['Muchas gracias', 'thanks'],
    ['Mil gracias', 'thanks'],
    ['Genial, gracias', 'thanks'],
    ['Te lo agradezco', 'thanks'],
    ['GRACIAS!', 'thanks'],
    ['Gracias por la información', 'thanks'],
    ['Gracias por los detalles', 'thanks'],
    ['Muchas gracias por los detalles', 'thanks'],
    ['Hola, gracias por la información', 'thanks'],
    ['Gracias por la información sobre laptops', 'thanks']
  ])('clasifica «%s» como %s', (message, expected) => {
    expect(classifySocialMessage(message)).toBe(expected);
  });

  it.each([
    ['Adiós', 'farewell'],
    ['Hasta luego', 'farewell'],
    ['Hasta pronto', 'farewell'],
    ['Chao', 'farewell'],
    ['Nos vemos', 'farewell'],
    ['Bye', 'farewell'],
    ['Hasta luego 👋', 'farewell'],
    ['Hasta luego, gracias por la información', 'farewell'],
    ['Hasta luego, gracias por los detalles', 'farewell']
  ])('clasifica «%s» como %s', (message, expected) => {
    expect(classifySocialMessage(message)).toBe(expected);
  });

  it.each([
    '¿Qué puedes hacer?',
    'En qué me ayudas',
    'Para qué sirves',
    'Qué sabes hacer'
  ])('clasifica «%s» como capabilities', (message) => {
    expect(classifySocialMessage(message)).toBe('capabilities');
  });

  it.each([
    'Hola, busco una laptop',
    'Buenos días, ¿tienen laptops?',
    'Gracias por el stock',
    'Hasta luego, ¿me muestras monitores?',
    'Quiero ver precios',
    '¿Cuánto cuesta la lap-001?',
    'Hola, mi presupuesto es 1000',
    'Recomiéndame algo barato',
    'Buenas, quisiera saber qué tienen',
    'Hola, estoy buscando una laptop',
    'Buenos días, necesito una computadora',
    'Hola, ¿qué productos tienen?',
    'Gracias, quiero consultar el stock',
    'Buenas, ¿tienen algo disponible?',
    'Hola, quiero ver opciones',
    'Gracias, quisiera saber el precio',
    'Buenos días, ¿me pueden mostrar detalles?',
    'Hola, busco algo económico',
    'Hola, me interesa una laptop',
    'Hola, ¿hacen envíos?',
    'Hola, ¿aceptan tarjeta?',
    'Buenas, ¿me recomiendas algo?',
    'Hola, ¿hacen entregas?',
    'Hola, ¿tienen garantía?',
    'Hola, ¿hay descuentos?',
    'Hola, ¿cuál es el horario?',
    'Hola, ¿dónde está la sucursal?',
    'Hola, ¿aceptan pagos con tarjeta?',
    'Hola, ¿hay cuotas?',
    'Hola, necesito factura',
    'laptop',
    '123',
    '',
    '   '
  ])('no intercepta «%s»', (message) => {
    expect(classifySocialMessage(message)).toBeNull();
  });
});

describe('hasCommercialGreeting (F1)', () => {
  it.each([
    'Hola, busco una laptop',
    'Buenos días, necesito una computadora',
    'Buenas, quisiera saber qué tienen',
    'Hola, ¿qué productos tienen?',
    'Hola, mi presupuesto es 1000',
    'Hey, quiero ver opciones',
    'Hola, ¿hacen envíos?',
    'Hola, ¿aceptan tarjeta?',
    'Buenas, ¿me recomiendas algo?',
    'Hola, ¿tienen garantía?',
    'Hola, ¿hay descuentos?',
    'Hola, ¿cuál es el horario?',
    'Hola, ¿dónde está la sucursal?',
    'Hola, necesito factura'
  ])('detecta saludo + petición comercial en «%s»', (message) => {
    expect(hasCommercialGreeting(message)).toBe(true);
  });

  it.each([
    'Hola',
    'Gracias',
    'Hasta luego',
    '¿Qué puedes hacer?',
    'Buenos días',
    'laptop',
    'busco una laptop',
    'Hola, ¿cómo estás?',
    'Hola, gracias por la información',
    'Hola, hasta luego',
    '',
    '   '
  ])('no marca «%s» como saludo comercial', (message) => {
    expect(hasCommercialGreeting(message)).toBe(false);
  });
});
