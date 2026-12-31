# 4. APU: análisis de precios unitarios

Un **APU** (análisis de precio unitario) calcula cuánto cuesta ejecutar **una unidad** de un rubro:
el precio sale de sumar equipo, mano de obra, materiales y transporte. Cada APU vive dentro de una
**versión** del presupuesto (§5.4) y es el que da precio a un ítem del presupuesto (§5.2). Este
capítulo cubre cómo listar, crear y editar APUs, cómo ajustar sus precios y su costo indirecto,
cómo ver de dónde sale cada número, cómo agregar la especificación técnica y cómo reutilizar un
APU como plantilla.

Procesos cubiertos: **P-19**, **P-20**, **P-21**, **P-22**, **P-23**, **P-26**, **P-27**, **P-45**.

Un APU tiene cuatro bloques, siempre en este orden:

| Bloque | Se llama en pantalla | Cómo se calcula cada fila                |
| ------ | -------------------- | ---------------------------------------- |
| **M**  | Equipo               | cantidad × tarifa por hora × rendimiento |
| **N**  | Mano de obra         | cantidad × jornal por hora × rendimiento |
| **O**  | Materiales           | cantidad × precio unitario               |
| **P**  | Transporte           | cantidad × tarifa                        |

El total del APU se arma así: **Costo Directo** (la suma de los cuatro bloques más la
**Herramienta Menor**) → **Costo Indirecto** (un porcentaje del directo) → **Costo Total**. Los
costos por hora de la mano de obra y del equipo **no se calculan aquí**: entran ya hechos en el
catálogo de insumos (§3).

El **precio unitario** del rubro en el presupuesto es el Costo Total redondeado. Con la regla inicial,
el costo de cada fila, la Herramienta Menor y el Costo Indirecto se redondean a **2 decimales**, y el
Costo Total y el precio unitario son el mismo número. Cada proyecto puede elegir otra regla (§2.4);
si con ella los dos números son distintos, el APU muestra ambos.

---

## 4.1 Ver y buscar los APUs de la versión <!-- P-19 · S-20 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener el proyecto abierto (§2.1). La lista muestra los APUs de la versión que elige el selector
  de la barra superior (§8.2).

**Pasos**

1. En el menú lateral del proyecto, entra en **APUs**.

   ![La lista de APUs de la versión](../img/04-apu/01-lista.png)

   La tabla muestra **Código**, **Descripción**, **Unidad**, **CD** (costo directo) y
   **Precio unitario**. Un icono de enlace junto al precio indica que el APU ya está vinculado a un ítem
   del presupuesto.

2. Escribe en **Buscar por código o descripción…** para filtrar la lista.

3. Pulsa la descripción de un APU, o **Abrir** en su menú **⋯**, para editarlo (§4.3).

4. La lista se reparte en páginas. Al pie, **Mostrando N de M APUs** dice cuántos ves y cuántos
   hay; si hay más de una página, las flechas **Página anterior** y **Página siguiente** te
   mueven entre ellas.

   ![El pie de la lista, con la paginación](../img/04-apu/02-paginacion.png)

   Al cambiar de versión en la barra superior, o al buscar, la lista vuelve a la primera página.

5. En el menú **⋯** de cada fila, **Duplicar** crea una copia del APU y **Eliminar** lo borra tras
   confirmar.

**Si algo sale mal**

- _"Sin versión seleccionada"_ → elige una versión en la barra superior.
- _"No hay APUs — Crea el primer APU para empezar."_ → la versión todavía no tiene ninguno (§4.2).
- No ves **Eliminar** en un APU → está vinculado a un ítem del presupuesto (lleva el icono de
  enlace). Quita primero el ítem del presupuesto (§5.1).
- _"No se puede eliminar: el APU está referenciado por otros elementos del presupuesto."_ → el
  servidor encontró un vínculo que la lista aún no mostraba; haz lo mismo.

**Al terminar:** ves los APUs de la versión, filtrados si buscaste, y puedes abrir, duplicar o
eliminar cualquiera.

---

## 4.2 Crear un APU <!-- P-20 · S-21 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener la lista **APUs** abierta (§4.1), en la versión donde quieres el APU.
- Para partir de una plantilla, que exista alguna (§4.6 las explica).

**Pasos**

1. Pulsa **Nuevo APU**. El diálogo tiene dos pestañas: **Desde cero** y **Desde plantilla**.

2. **Desde cero.** Completa los tres campos.

   ![Diálogo Nuevo APU, desde cero](../img/04-apu/03-nuevo-apu.png)

   | Campo       | ¿Obligatorio?     | Formato o valores                                                                                                                                      |
   | ----------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
   | Código      | Según el proyecto | Si el proyecto genera los códigos solo (§2.4), el campo queda bloqueado con _"Generado automáticamente"_. Si no, escribe uno, por ejemplo **APU-005**. |
   | Descripción | Sí                | Texto                                                                                                                                                  |
   | Unidad      | Sí                | Texto, por ejemplo **m3**, **m2**, **u**                                                                                                               |

3. **Desde plantilla.** Cambia a la pestaña **Desde plantilla**, busca la que necesitas y púlsala.
   La **Descripción** y la **Unidad** se rellenan con las de la plantilla y puedes cambiarlas.
   Aparece el aviso _"Los valores son referenciales y deben revisarse"_. Si vuelves a **Desde cero**,
   el APU se crea vacío, sin la plantilla.

   ![Diálogo Nuevo APU, desde plantilla](../img/04-apu/04-nuevo-apu-plantilla.png)

   - El sistema trae cientos de plantillas, sacadas de los APUs de obras publicadas. Cada una dice
     de qué obra sale, por ejemplo **Cubiertas UPEC**. Fíjate en ese dato si dos se llaman igual:
     no llevan los mismos insumos.
   - Basta el comienzo de cada palabra: _"excav"_ encuentra _"excavación"_ y _"110"_, _"110mm"_. Si
     escribes varias, el nombre debe tenerlas todas. Con un guion delante la excluyes:
     _"hormigón -losa"_.
   - Para ver solo las tuyas, desmarca **Sistema**.

   La plantilla trae los insumos, las cantidades y los rendimientos, **no los precios**. Si tu
   proyecto ya tiene un insumo, se usa con el precio que le pusiste; si no lo tiene, se copia de la
   base de insumos (§3).

4. Pulsa **Crear APU**. Se abre el editor del APU nuevo (§4.3).

> **Otra forma de crear rubros.** En **Workspace**, el botón **Agregar APU** abre un diálogo con
> dos caminos: **Crear manualmente** (el APU completo, con sus insumos, de una vez) y **Agregar
> plantillas** (una o varias a la vez, con búsqueda y la casilla **Incluir plantillas del
> sistema**). Ahí además eliges el **Capítulo de destino**; por defecto va **Al final (última
> hoja)**. El APU que se crea desde ahí queda ya vinculado a un ítem del presupuesto.
>
> Las plantillas que marcas quedan anotadas debajo de la lista, aunque cambies la búsqueda; la **X**
> quita una. Entran con **cantidad 1**: pon la real en **Presupuesto** (§5.2). Si el presupuesto no
> tiene capítulos, crea uno antes (§5.1).

**Si algo sale mal**

- _"El código ya existe"_ → otro APU de la misma versión usa ese código; escribe otro.
- _"Insumos: 2 sin precio · 1 con otro precio · 3 con otro código"_ → la plantilla se aplicó. El aviso
  se cierra solo; **Ver detalle** abre la lista:
  - **Sin precio**: esas filas quedaron en cero. Complétalas en el editor.
  - **Con otro precio**: se usó el de tu proyecto, y ves también el de la base de insumos. Si
    prefieres otro, edita el insumo en tu proyecto (§3.2); cambia en todos los APUs que lo usan.
  - **Con otro código**: no tienes que hacer nada. En tu proyecto ese código ya era de otro insumo, y
    el de la plantilla entró con un número añadido, por ejemplo _REV-C (2)_.
- _"No hay plantillas con «…»"_ → prueba con otras palabras o con menos.
- _"Error al crear APU"_, con el motivo que da el servidor → corrige lo que indica y repite.

**Al terminar:** el APU existe en la versión, con sus cuatro bloques y la fila de Herramienta
Menor, y entras directamente a editarlo.

---

## 4.3 Editar un APU <!-- P-21 · S-22 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Haber abierto un APU desde la lista (§4.1) o recién creado (§4.2).

**Pasos**

1. El editor muestra arriba el **código**, la **descripción** y la **unidad**; a la izquierda, los
   cuatro bloques; a la derecha, la tarjeta **Costo unitario** con los totales.

   ![El editor de APU](../img/04-apu/05-editor.png)

   **Lo que se puede cambiar está dentro de un campo con borde**; lo demás es calculado.

2. Para cambiar el encabezado, pulsa **Editar encabezado**, modifica **Código**, **Descripción** o
   **Unidad** y pulsa **Guardar** (o **Cancelar**).

3. Para agregar una fila, pulsa **Agregar insumo** en el bloque que corresponde. Se abre
   **Seleccionar insumo**. Escribe en **Buscar insumo…** y pulsa el insumo que quieres.

   El selector trae tres fuentes. Por defecto abre en **Local**: **solo los insumos de la base de
   tu proyecto**.

   ![Selector de insumo, en Local](../img/04-apu/06-selector-local.png)

   Con **Central** ves solo las bases centrales; con **Combinada**, las dos juntas. Cada resultado
   lleva la etiqueta **Local** o **Central** y, si viene de una base con nombre, el nombre de esa
   base.

   ![Selector de insumo, en Combinada](../img/04-apu/07-selector-combinada.png)

   La fila entra con el precio del insumo (§4.4). Si tu proyecto ya
   tiene ese mismo insumo con otro precio, el sistema te pregunta cuál usar. Si el código ya es de
   otro insumo, o está en otra unidad, el que elegiste se agrega con un código como _EQ-0001 (2)_.

4. Para cambiar un valor, pulsa su campo en la fila, escribe el nuevo y
   confirma con **Enter** o saliendo del campo. **Esc** cancela. El sistema recalcula el APU en
   cuanto guardas.

   | Columna     | Bloques              | Qué se escribe                                               | Si es inválido           |
   | ----------- | -------------------- | ------------------------------------------------------------ | ------------------------ |
   | Cantidad    | los cuatro           | Número mayor que 0; admite fracciones (por ejemplo 0.10)     | _"Debe ser mayor que 0"_ |
   | Rendimiento | Equipo, Mano de obra | Número mayor que 0. Lo escribes tú; el sistema no lo calcula | _"Debe ser mayor que 0"_ |
   | Tarifa/hr   | Equipo               | Ver §4.4                                                     | Ver §4.4                 |
   | Jornal/hr   | Mano de obra         | Ver §4.4                                                     | Ver §4.4                 |
   | Precio      | Materiales           | Ver §4.4                                                     | Ver §4.4                 |
   | Tarifa      | Transporte           | Ver §4.4                                                     | Ver §4.4                 |

   Los valores calculados (**Costo hora**, **Costo**) no se escriben: salen de los anteriores.

5. Para reordenar las filas de un bloque, arrastra la fila por el asa de la izquierda, o usa **Subir
   fila** y **Bajar fila** en su menú **⋯**. El botón derecho sobre la fila abre el mismo menú.

6. Para quitar una fila, pulsa **Eliminar fila** en su menú **⋯**. Se elimina al instante.

> **La fila de Herramienta Menor.** Aparece sola en el bloque Equipo, vale _%HM × Subtotal de Mano
> de obra_ y se recalcula cuando cambia la mano de obra. No tiene cantidad, rendimiento ni precio
> editables y no se puede eliminar; **sí puedes moverla** de lugar dentro del bloque.
>
> El porcentaje es el del proyecto. Si un APU necesita otro, cámbialo en el pie del editor, en
> **% Herramienta menor**; deja el campo vacío para volver a usar el del proyecto.

**Si algo sale mal**

- Una celda queda en rojo con un mensaje → el valor no pasó la validación (_"Debe ser mayor que
  0"_) o el servidor lo rechazó; la celda muestra el motivo. Corrígelo y confirma otra vez.
- Una fila con la etiqueta **Pendiente** no tiene todavía un insumo asociado.
- _"No se pudo guardar el cambio"_ encima del editor → inténtalo de nuevo; si persiste, recarga la
  página.
- _"APU no encontrado"_ → el APU ya no existe en esa versión (por ejemplo, otra versión lo borró).

**Al terminar:** los cambios se guardan por celda y los totales de la tarjeta **Costo unitario**
(y, por extensión, los del presupuesto y el cronograma) se actualizan solos.

---

## 4.4 Ajustar el precio de una fila <!-- P-22 · S-22 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener un APU abierto con al menos una fila de insumo (§4.3).

El precio de una fila (tarifa, jornal o precio, según el bloque) puede venir de dos sitios:

| Origen       | Cómo se ve en el editor                   | Significado                                                                                                         |
| ------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Heredado** | Campo con borde gris                      | La fila usa el precio actual del insumo en la base del proyecto. Si el insumo cambia (§3.2), la fila cambia con él. |
| **Manual**   | Campo con borde amarillo y una flecha (↺) | Escribiste un precio propio solo para esta fila. El insumo no cambia.                                               |

**Pasos**

1. Pulsa el precio de la fila, escribe el valor y confirma. El borde pasa a amarillo.

   El precio admite como máximo **2 decimales**. Si el insumo se importó con más, la celda lo
   muestra recortado; si no lo tocas, se conserva el exacto.

2. Para volver al precio del insumo, pulsa la flecha **↺** que está junto al campo.

   Dejar el precio vacío y confirmar también restaura la herencia.

**Si algo sale mal**

- _"Debe ser mayor que 0 o vacío para heredar"_ → el precio es cero o negativo.
- _"Máximo 2 decimales"_ → el precio tiene más decimales de los permitidos.

**Al terminar:** la fila usa el precio que elegiste, o vuelve a seguir al insumo.

> **Para bajar costos de toda la obra** no hace falta tocar fila por fila: edita el precio del
> insumo en **Insumos** (§3.2), o con el lápiz de la pestaña **Insumos** del **Workspace** (§4.9), y
> todas las filas con el precio heredado lo toman de inmediato.

---

## 4.5 Costo indirecto del APU <!-- P-23 · S-22 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada, **si el proyecto tiene activado
_Permitir CI individual por APU_** (**Parámetros**, §2.4).

**Antes de empezar**

- Saber el porcentaje del proyecto, que es el que usan por defecto todos los APUs. La tarjeta
  **Costo unitario** muestra el que aplica a este APU en **% CI**.

**Pasos**

1. En la tarjeta **Costo unitario**, pulsa el campo de **% CI**. Si el proyecto no tiene activado
   ese interruptor, el porcentaje se ve sin borde y no se puede cambiar.

   ![Editando el porcentaje de indirectos](../img/04-apu/09-ci-editar.png)

2. Escribe el porcentaje con punto decimal (por ejemplo **12.5**) y pulsa **OK**, o **Enter**. **X**
   o **Esc** cancelan.

3. El APU pasa a mostrar la etiqueta **Valor propio** junto al porcentaje, y debajo aparece
   **Usar valor del proyecto** con el porcentaje del proyecto entre paréntesis. Púlsalo para volver
   a heredar.

   **0 es un valor válido.** Si escribes **0**, el APU queda con **0 %** de costos indirectos
   (su **Costo Total** es igual al **Costo Directo**); no es lo mismo que dejar el campo vacío, que
   hereda el porcentaje del proyecto.

   ![APU con 0 % de indirectos propio](../img/04-apu/08-ci-propio-cero.png)

**Si algo sale mal**

- _"Ingresa un número válido"_ → lo escrito no es un número.
- Un aviso de decimales → el porcentaje admite como máximo 4 decimales.
- Si el servidor rechaza el valor, el motivo aparece bajo el campo.

**Al terminar:** el **Costo Indirecto** y el **Costo Total** del APU se recalculan; el porcentaje del
proyecto no cambia.

---

## 4.6 Guardar un APU como plantilla y administrar tus plantillas <!-- P-26 · S-25, S-36 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener un APU armado (§4.3).

**Pasos**

1. En el editor, pulsa **Guardar como plantilla**, arriba, junto a **Editar encabezado**.

   ![Diálogo Guardar como plantilla](../img/04-apu/12-guardar-plantilla.png)

   | Campo                  | ¿Obligatorio? | Formato o valores | Si lo dejas vacío            |
   | ---------------------- | ------------- | ----------------- | ---------------------------- |
   | Nombre                 | Sí            | Texto             | _"El nombre es obligatorio"_ |
   | Descripción (opcional) | No            | Texto             | Se queda vacía               |

2. Pulsa **Guardar plantilla**. Un aviso confirma: _"Plantilla guardada. Puedes verla en Mis
   plantillas."_ La plantilla guarda insumos, cantidades y rendimientos, **no precios**.

3. Para administrarlas, entra en **Plantillas APU**, en la sección **General** del menú lateral.

   ![Pantalla Plantillas APU](../img/04-apu/13-plantillas-apu.png)

   **Personales** lista las tuyas.

   ![Pestaña Sistema de Plantillas APU](../img/04-apu/14-plantillas-sistema.png)

   **Sistema** lista las que trae la plataforma y las que publica el administrador, solo de
   consulta. Tiene buscador, va por páginas y en **Origen** dice de qué obra sale cada una; deja el
   ratón encima para ver el proceso y el número del APU.

   Por cada plantilla:

   - **Ver plantilla** (ojo) muestra su contenido.
   - **Renombrar plantilla** (lápiz), solo en las personales: escribe el nombre nuevo y confirma con
     **Guardar nombre**.
   - **Eliminar plantilla** (papelera), solo en las personales: pide confirmación y **no afecta a
     los APUs que ya creaste con ella**.

**Si algo sale mal**

- _"Error al guardar la plantilla"_ → inténtalo de nuevo.
- _"No tienes plantillas — Guarda un APU como plantilla desde el editor para verlo aquí."_ → aún
  no has guardado ninguna.

**Al terminar:** la plantilla queda disponible en **Nuevo APU → Desde plantilla** (§4.2) y en
**Workspace → Agregar APU**, para cualquiera de tus proyectos.

---

## 4.7 Ver el desglose de un cálculo <!-- P-27 · S-26 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada (es una vista de solo lectura).

**Antes de empezar**

- Tener un APU abierto (§4.3).

**Pasos**

1. En la tarjeta **Costo unitario**, pulsa **Desglose**.

   ![Desglose de cálculo](../img/04-apu/10-desglose.png)

2. El diálogo muestra el **%HM** y el **%CI aplicado** arriba, y, por cada bloque (**M · Equipo**,
   **N · Mano de obra**, **O · Materiales**, **P · Transporte**), cada fila con **su operación y su
   resultado**, y el subtotal del bloque. Al final, **CD**, **CI** y **CT**, y el
   **Precio unitario** si no es igual al **CT**.

   Sirve para comprobar de dónde sale cada número: por ejemplo, una fila de Equipo se lee como
   _cantidad × tarifa × rendimiento_.

**Al terminar:** nada que confirmar; cierra el diálogo con **×** o **Esc**.

---

## 4.8 Especificación técnica del APU <!-- P-45 · S-22 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener un APU abierto (§4.3).

La **especificación técnica** (ET) es el texto que acompaña al APU en el pliego: procedimiento
constructivo, materiales, ensayos, forma de medición y pago. Se exporta junto con el proyecto como
documento Word (§7).

**Pasos**

1. Debajo de los bloques, abre la tarjeta **Especificación técnica** pulsando su título. Si el APU
   ya tiene texto, abre sola.

   ![Panel de especificación técnica](../img/04-apu/11-especificacion-tecnica.png)

2. Escribe o edita el texto. Un contador muestra los **bytes usados de 65,536**.

3. Pulsa **Guardar**.

**Si algo sale mal**

- El contador se pone en rojo y **Guardar** se desactiva → el texto pasó el límite de 65,536
  bytes; acórtalo. Las tildes y la **ñ** ocupan dos bytes.
- _"No se pudo guardar la especificación técnica"_ → inténtalo de nuevo.

**Al terminar:** la especificación queda guardada con el APU.

---

## 4.9 Editar un APU y sus insumos desde el Workspace <!-- P-14, P-21, P-22 · S-15, S-22 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener el proyecto abierto en **Workspace** y pulsar un rubro del presupuesto.

**Pasos**

1. **Solo en este APU.** En la pestaña **APU**, pulsa **Editar APU**. Se abre el mismo editor de §4.3
   en un diálogo, con el precio unitario siempre a la vista abajo. La especificación técnica se
   escribe en su propia pestaña.

2. **En todo el proyecto.** En la pestaña **Insumos** ves cada insumo del APU con su precio y su
   origen: **Heredado** o **Manual**. Pulsa el lápiz de una fila para editar el insumo.

   Antes de guardar, el diálogo dice en cuántos APU se usa y en cuántos se aplicará el precio nuevo,
   **contando todas las versiones del proyecto**. Los que tienen precio manual no cambian. Los demás
   proyectos y las bases centrales tampoco.

**Al terminar:** el APU, el presupuesto y el cronograma se recalculan solos.
