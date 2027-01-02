# 7. Documentos

Este capítulo cubre cómo descargar los entregables de una versión del presupuesto: el
**presupuesto**, los **APUs**, las **especificaciones técnicas** y el **cronograma valorizado**. El
sistema genera los archivos y los baja a tu equipo; no los firma ni los envía a ningún portal.

Procesos cubiertos: **P-37**.

Todo lo de este capítulo trabaja sobre **una** versión del presupuesto: la que muestra el selector
de la barra superior (§8.2). Por defecto es la **vigente** (§5.4).

---

## 7.1 La pantalla Documentos <!-- P-37 · S-35 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener el proyecto abierto y la versión elegida en la barra superior.

**Pasos**

1. En el menú lateral del proyecto, entra en **Documentos**. La pantalla se titula **Exportar** y
   dice de qué versión descargarás.

   ![La pantalla Documentos](../img/07-documentos/01-documentos.png)

   Hay cuatro bloques, cada uno con su propio botón:

   | Bloque                     | Qué descarga                             | Formatos                       |
   | -------------------------- | ---------------------------------------- | ------------------------------ |
   | **Documentos disponibles** | **Especificaciones técnicas (DOCX)**     | Word                           |
   | **Presupuesto**            | El presupuesto de la versión             | Excel o PDF                    |
   | **APUs referenciados**     | Los APUs que usa el presupuesto          | Excel o PDF                    |
   | **Cronograma valorizado**  | El cronograma con sus montos por período | Excel, PDF o MS Project (.xml) |

2. Pulsa el botón del documento que quieres. El archivo se genera en el servidor y la descarga
   empieza sola. Cada enlace de descarga sirve **una sola vez**: si lo pierdes, vuelve a pulsar el
   botón.

**Si algo sale mal**

- _"Sin versión de presupuesto"_ → el proyecto no tiene ninguna versión; no hay nada que exportar
  (§5.4).
- Un botón está apagado y hay un aviso rojo encima → el documento no se puede generar todavía; mira
  §7.4.

**Al terminar:** el archivo queda en la carpeta de descargas de tu navegador.

---

## 7.2 Presupuesto <!-- P-37 · S-35 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Pasos**

1. En el bloque **Presupuesto**, elige el **Formato de presupuesto**: **Excel (.xlsx)** o **PDF
   (.pdf)**.

2. Con **PDF**, aparece **Orientación del PDF A4**: **Vertical** u **Horizontal**.

   ![Opciones de presupuesto en PDF](../img/07-documentos/02-opciones-presupuesto.png)

3. Pulsa **Descargar presupuesto**.

**Al terminar:** se descarga el presupuesto de la versión elegida. Siempre incluye:

- La columna **Peso relativo (%)**: qué parte del total representa cada rubro (su precio total
  dividido para el total del presupuesto, por 100).
- El **precio total de la oferta en números y en letras**, con 2 decimales y sin IVA.

Las dos cosas las pide el modelo de licitación de obras del SERCOP de 2026 y no se pueden quitar.

---

## 7.3 APUs y especificaciones técnicas <!-- P-37 · S-35 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**APUs**

1. En **APUs referenciados**, elige el **Formato de APUs**: **Excel (.xlsx)** o **PDF (.pdf)**.

2. Con **Excel**, aparece **Organización de APUs**:

   ![Opciones de APUs en Excel](../img/07-documentos/04-apus-organizacion.png)

   | Valor        | Qué significa                                  |
   | ------------ | ---------------------------------------------- |
   | **Pestañas** | Cada APU en su propia hoja                     |
   | **Apilado**  | Todos los APUs uno debajo del otro en una hoja |

3. Pulsa **Descargar APUs**.

**Especificaciones técnicas**

1. En **Documentos disponibles**, pulsa **Descargar**, junto a **Especificaciones técnicas
   (DOCX)**. El documento reúne las especificaciones de los APUs que las tienen (§4.8).

2. Si ningún APU del presupuesto tiene especificación técnica, el sistema no genera un documento
   vacío: avisa con el motivo.

   El aviso dice, tal cual: _"El presupuesto no contiene APUs con Especificaciones Técnicas para
   exportar"_. Escribe al menos una en el editor de APU (§4.8) y repite.

**Al terminar:** el archivo se descarga.

---

## 7.4 Cuándo un documento no se puede descargar <!-- P-37 · S-35 -->

Antes de generar un archivo, el sistema revisa que el documento saldría bien. Si encuentra un
problema, **apaga el botón** y te dice cuál es; no hay forma de forzarlo.

**Pasos**

1. Si al **presupuesto** le falta algo, un aviso rojo, **El presupuesto no puede exportarse**, abre
   la pantalla. Dice cuántos rubros fallan y por qué, y cada motivo lleva un enlace a donde se
   arregla:

   | Motivo                          | Enlace                   | Qué hacer                               |
   | ------------------------------- | ------------------------ | --------------------------------------- |
   | Precio unitario cero            | **Completar los APUs**   | Completa el APU del ítem (§4.3)         |
   | Filas sin insumo y con precio 0 | **Completar los APUs**   | Completa esas filas del APU (§4.3)      |
   | Cantidad cero                   | **Poner las cantidades** | Pon la cantidad de obra del ítem (§5.2) |
   | Sin actividad en el cronograma  | **Abrir el cronograma**  | Revisa el cronograma (§6)               |
   | Falta el cronograma             | **Crear el cronograma**  | Crea el cronograma (§6)                 |

   Debajo salen los 10 primeros rubros, en el orden del presupuesto, y cuántos más hay. Mientras ese
   aviso esté, **Descargar** (especificaciones técnicas) y los documentos afectados quedan apagados.

2. Si el **cronograma** no está completo, el bloque **Cronograma valorizado** lo explica.

   El aviso nombra las actividades que faltan por asignar y el enlace **Abrir el cronograma** te
   lleva a la pantalla de §6 para completarlas. Si todavía no hay cronograma, el enlace es **Crear el
   cronograma**. Un cronograma en **borrador** no se exporta (§6.4).

3. Un **aviso amarillo** (**Avisos**) no bloquea: por ejemplo, avisa de que el cronograma está
   **desactualizado** (§6.6) y aun así deja descargar.

   El presupuesto y los APUs avisan también cuando hay importes con más de 2 decimales, porque el
   modelo del SERCOP de 2026 pide 2. Pueden salir los dos avisos a la vez:

   | Causa                                                     | Dónde se cambia                                      |
   | --------------------------------------------------------- | ---------------------------------------------------- |
   | La regla de redondeo deja importes con más de 2 decimales | **Parámetros** → **Redondeo de los cálculos** (§2.4) |
   | Hay tarifas o precios de insumos con más de 2 decimales   | El precio de cada uno, en **Insumos** (§3.2)         |

   Si tu proceso es anterior a diciembre de 2026, puedes descargar sin cambiar nada.

**Al terminar:** cuando arreglas el problema, el aviso desaparece solo y el botón se activa.

---

## 7.5 Cronograma valorizado <!-- P-37 · S-35 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Pasos**

1. En el bloque **Cronograma valorizado**, elige el **Formato**:

   | Formato               | Para qué sirve                               |
   | --------------------- | -------------------------------------------- |
   | **Excel (.xlsx)**     | Hoja de cálculo con el cronograma valorizado |
   | **PDF (.pdf)**        | Documento listo para imprimir                |
   | **MS Project (.xml)** | Archivo que se abre en Microsoft Project     |

2. Con **PDF**, aparece **Papel del PDF de cronograma**: **A4 horizontal** o **A3 horizontal**.

   ![Cronograma en PDF](../img/07-documentos/05-cronograma-pdf.png)

3. Pulsa **Descargar cronograma**. También puedes hacerlo desde el propio **Gantt**, con el icono
   de descarga de arriba a la derecha (§6.2).

**Si algo sale mal**

- Un cronograma en **borrador** no se puede descargar (§7.4).
- Con **MS Project (.xml)** el servidor exige además la **fecha de inicio** del proyecto; si
  falta, el aviso rojo de ese formato lo dice y el botón queda apagado hasta que la completes.
- _"Error al descargar"_, o el motivo que da el servidor → inténtalo de nuevo.

**Al terminar:** el archivo se descarga. Si el cronograma está desactualizado, un aviso lo recuerda
en pantalla.

---

## Lo que no hace esta pantalla

- **No firma ni envía** nada a SERCOP: el alcance termina en el archivo descargado.
- **No genera un `.mpp`** de Project: el formato de Project es el `.xml`.
