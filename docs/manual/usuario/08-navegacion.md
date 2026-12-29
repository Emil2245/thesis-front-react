# 8. Moverse por la aplicación

Este capítulo explica el armazón que rodea todas las pantallas: el menú lateral, la barra
superior, cómo cambiar de proyecto y de versión, y qué significan los avisos y las páginas de
error que aparecen en cualquier parte.

Procesos cubiertos: **P-43**, **P-44**.

---

## 8.1 El menú lateral y la barra superior <!-- P-43 · S-43 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener la sesión iniciada (ver §1.2).

**Pasos**

1. El menú lateral tiene hasta tres secciones. Cuál ves depende de si tienes un proyecto abierto
   y de si eres administrador:

   | Sección                 | Cuándo aparece            | Qué contiene                                                                                                                      |
   | ----------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
   | **General**             | Siempre                   | **Proyectos**, **Insumos**, **Plantillas APU**                                                                                    |
   | _(nombre del proyecto)_ | Con un proyecto abierto   | **Resumen**, **Workspace**, **Insumos**, **APUs**, **Presupuesto**, **Cronograma**, **Documentos**, **Parámetros**, **Versiones** |
   | **Administración**      | Solo para administradores | Usuarios, Bases, Plantillas, Parámetros, Valores ref., Logs                                                                       |

   ![La aplicación completa, con menú lateral y barra superior](../img/08-navegacion/01-shell.png)

2. Con un proyecto abierto, el bloque de en medio lleva el **nombre del proyecto** como título y
   da acceso directo a sus nueve pantallas.

   ![El menú lateral con sus secciones](../img/08-navegacion/02-menu-lateral.png)

3. En la barra superior, el icono de la izquierda pliega y despliega el menú lateral. A su lado
   viven las **migas de pan**, que muestran dónde estás: **Proyectos › (proyecto) › (pantalla)**.

   ![La ruta de migas de pan](../img/08-navegacion/05-breadcrumb.png)

**Si algo sale mal**

- El menú lateral no muestra ningún proyecto en medio → todavía no has abierto uno; entra desde
  **Proyectos** (§2.1).

**Al terminar:** sabes en qué proyecto y en qué pantalla estás en todo momento, sin tener que
volver a Proyectos para orientarte.

> **Administración solo para administradores.** Todas sus entradas —**Usuarios**, **Bases**,
> **Plantillas**, **Parámetros**, **Valores ref.** y **Logs**— están operativas.

---

## 8.2 Cambiar de proyecto y de versión <!-- P-43 · S-43 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada, dentro de un proyecto.

**Antes de empezar**

- Tener al menos dos proyectos o dos versiones para notar el cambio.

**Pasos**

1. En las migas de pan, pulsa el **nombre del proyecto**. Se despliega la lista de tus proyectos,
   con su código y su nombre.

   ![El selector de proyecto desplegado](../img/08-navegacion/03-selector-proyecto.png)

2. Pulsa un proyecto de la lista para entrar en él. Sales del que tenías abierto.

3. En pantallas que trabajan sobre una versión del presupuesto (ver tabla de abajo), la barra
   superior muestra además el **selector de versión**, a la derecha. Pulsa para ver las versiones
   disponibles; la marca junto al nombre indica cuál es la **vigente**.

   ![El selector de versión desplegado](../img/08-navegacion/04-selector-version.png)

4. Elige una versión para verla. El cambio queda en la dirección web (parámetro `?v=`), así que
   puedes copiar el enlace y volver directamente a esa versión.

**Si algo sale mal**

- _"Sin versiones"_ en vez del selector → el proyecto todavía no tiene ninguna versión del
  presupuesto.

**Al terminar:** estás viendo el proyecto o la versión que elegiste. Solo tus propios proyectos
aparecen en el selector; los de otros usuarios no son accesibles ni por su dirección web (ver
§8.3).

### Qué depende de la versión y qué no

Esta es la confusión más común: **no todo lo que ves en un proyecto cambia cuando cambias de
versión.**

| Pantalla    | ¿Depende de la versión activa?               |
| ----------- | -------------------------------------------- |
| APUs        | Sí                                           |
| Presupuesto | Sí                                           |
| Cronograma  | Sí                                           |
| Documentos  | Sí                                           |
| Versiones   | Sí — es donde comparas y cambias entre ellas |
| Insumos     | No — es del proyecto entero                  |
| Parámetros  | No — es del proyecto entero                  |

Si cambias de versión y no ves tus datos, primero comprueba en qué versión estás: es la causa más
frecuente de "el sistema perdió mi trabajo", cuando en realidad sigue en la otra versión.

---

## 8.3 Estados, avisos y páginas de error <!-- P-44 · S-44 -->

**Quién puede hacerlo:** cualquier usuario; estos avisos son del sistema, no una acción que se
active a propósito.

Mientras usas la aplicación verás, según la pantalla:

- **Esqueletos de carga**: bloques grises con animación mientras llega la respuesta del servidor,
  en vez de una pantalla en blanco.
- **Estados vacíos con llamada a la acción**: por ejemplo _"No hay proyectos — Crea tu primer
  proyecto para empezar. …"_ (§2.1).
- **Avisos de error o de éxito** (toasts) en la esquina, tras guardar, importar o exportar algo.
  Por ejemplo, al editar los datos de un proyecto: _"Proyecto actualizado"_.
- **Confirmación antes de cualquier acción que borra algo**, con el nombre de lo que vas a borrar
  y un botón **Eliminar** independiente del de **Cancelar** (ver el ejemplo completo en §2.5).

**Pasos para ver las páginas de error**

1. Si entras a una dirección que no existe, ves la página **404**.

2. Si intentas entrar a una pantalla de administración sin ser administrador, ves la página
   **403**.

3. Ambas llevan un enlace **Volver a mis proyectos**.

**Si algo sale mal**

- Un error inesperado en la aplicación (no un 404 ni un 403) muestra una pantalla con el título
  **Error**, el texto _"Ocurrió un error inesperado. Intenta de nuevo."_ y un botón
  **Reintentar**, que recarga la página.

**Al terminar:** sabes distinguir un **404** (la página no existe, o el recurso no es tuyo) de un
**403** (existe, pero no tienes el rol para verla).

> **Los proyectos de otro usuario dan «no encontrada», no «sin permiso».** Es a propósito: así
> nadie puede confirmar, por la respuesta de la página, si un proyecto ajeno existe o no.

---

## 8.4 Empezar un proyecto a partir de otro

No hace falta volver a escribir lo que ya existe. Tienes tres caminos:

| Quieres partir de…       | Dónde está                                                    |
| ------------------------ | ------------------------------------------------------------- |
| Un proyecto tuyo         | **Duplicar**, en el menú **⋯** del proyecto (§2.8)            |
| Una obra del sistema     | **Proyectos de ejemplo**, en la pantalla **Proyectos** (§2.6) |
| Un solo APU de otra obra | **Desde plantilla**, al crear un APU (§4.2)                   |

Con **Solo estructura y precios** la copia trae los capítulos, los rubros y los APUs, con las
cantidades en cero.
