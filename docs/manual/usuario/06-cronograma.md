# 6. Cronograma de ejecución

El **cronograma** reparte la obra en el tiempo: cada ítem del presupuesto tiene una **actividad**
que dice en qué períodos se ejecuta y cuánto de su peso cae en cada uno. Como el peso de cada
actividad es su monto dividido por el total del presupuesto, el avance del cronograma está
**ponderado por dinero**: un rubro caro pesa más que uno barato.

Este capítulo cubre cómo crear y reconfigurar el cronograma, cómo programar las actividades en el
Gantt, cómo leer las tres vistas (**Gantt**, **Cronograma valorizado** y **Curva S**) y qué
significa la alerta de **Desactualizado**.

Procesos cubiertos: **P-33**, **P-34**, **P-35**, **P-36**.

Hay **un cronograma por versión** del presupuesto (§5.4). Lo que ves en esta pantalla es el de la
versión que muestra el selector de la barra superior.

> **Las actividades no se crean a mano.** El sistema crea una actividad por cada ítem del
> presupuesto y la mantiene al día: si agregas o quitas un ítem (§5.2), su actividad aparece o
> desaparece sola. Así ningún ítem queda sin cronograma.

---

## 6.1 Crear el cronograma <!-- P-33 · S-34 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener un presupuesto con ítems (§5.2) y la versión elegida en la barra superior.

**Pasos**

1. En el menú lateral del proyecto, entra en **Cronograma**. Si la versión todavía no tiene uno,
   ves _"No hay cronograma para esta versión del presupuesto."_

   ![Cronograma sin configurar](../img/06-cronograma/01-sin-cronograma.png)

2. Pulsa **Crear cronograma**.

   ![Diálogo Crear cronograma](../img/06-cronograma/02-crear.png)

   | Campo              | ¿Obligatorio? | Formato o valores                                                                    | Si es inválido                                                                      |
   | ------------------ | ------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
   | Unidad de tiempo   | Sí            | **Semana** o **Mes**; viene con la del plazo del proyecto                            | —                                                                                   |
   | Número de períodos | Sí            | Entero de 1 a 520 en semanas, o de 1 a 120 en meses; viene con el plazo del proyecto | _"El número de períodos debe estar entre 1 y N para mes."_ y **Crear** se desactiva |

3. Pulsa **Crear**. Un aviso confirma _"Cronograma creado"_.

**Si algo sale mal**

- _"Este presupuesto ya tenía cronograma; se recargó el existente"_ → alguien (o tú, en otra
  pestaña) ya lo había creado; la pantalla muestra el que existe.
- _"Error al crear cronograma"_, con el motivo del servidor → corrige lo que indica y repite.

**Al terminar:** el cronograma existe, con una actividad por ítem y **sin nada programado**. Pasa a
§6.2.

---

## 6.2 Programar las actividades en el Gantt <!-- P-34 · S-33 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener el cronograma creado (§6.1).

**Pasos**

1. En **Cronograma**, la pestaña **Gantt** muestra el **Gantt jerárquico**: los capítulos del
   presupuesto, con sus ítems debajo, y un período por columna (**M1**, **M2**… para meses;
   **S1**, **S2**… para semanas).

   ![El Gantt jerárquico](../img/06-cronograma/04-gantt.png)

   Cada ítem con actividad muestra su **Peso (%)** —el porcentaje que representa del total del
   presupuesto— y, en cada período programado, una barra con el porcentaje que se ejecuta ahí. La
   barra de un capítulo es solo un resumen de lo que contiene. Al pie, las filas **Avance por
   período** y **Avance acumulado** suman todas las actividades; el acumulado debe llegar a
   **100.00 %**.

   Un capítulo se pliega y despliega con la flecha de su fila (**Expandir capítulo** /
   **Contraer capítulo**).

   Para encontrar un ítem en un cronograma largo, escribe en **Buscar…** parte de su número, de su
   código o de su descripción y pulsa **Intro**: el Gantt despliega el capítulo, centra la fila y
   la resalta. **Intro** y **Mayús** + **Intro** (o las flechas de al lado) van a la coincidencia
   siguiente y a la anterior. Usa este buscador y no el del navegador (**Ctrl** + **F**), que en los
   proyectos grandes no encuentra las filas que están lejos de la zona visible.

2. **Agregar una barra.** Pulsa un período vacío de la fila de la actividad (el cursor muestra un
   **+**), o arrastra sobre varios períodos seguidos. La actividad queda programada en ese período y el sistema
   reparte su peso en partes iguales entre los períodos con barra.

3. **Mover una barra.** Arrástrala a otros períodos. **Cambiar su duración:** arrastra uno de sus
   bordes. Con el teclado, enfoca la barra y usa **←** / **→** para moverla, **Mayús** + **←** / **→** para
   cambiar su duración y **Supr** para eliminarla.

4. **Una actividad en varios tramos.** Una actividad puede tener varias barras separadas (por
   ejemplo, **M2** y **M4**). Dos barras de la misma actividad no pueden solaparse: si intentas
   mover una sobre otra, un aviso dice _"El destino se solapa con otro segmento de la
   actividad"_ y no pasa nada.

5. **Fijar el peso de un período.** Haz doble clic en un período con barra (o clic derecho →
   **Editar peso de…**). Se abre un diálogo con el peso de la actividad en ese período.

   ![Diálogo de peso del período](../img/06-cronograma/05-peso-del-mes.png)

   Mueve el control, o escribe el porcentaje, para decidir cuánto del peso de la actividad se
   ejecuta en ese período; los demás períodos con barra se reparten el resto en partes iguales. La
   tabla de abajo muestra el resultado, y los períodos fijados llevan la marca **fijo**. Pulsa
   **Guardar**. Si ya habías fijado el período, **Repartir en partes iguales** deshace el ajuste.

6. **Cortar, unir y eliminar.** Clic derecho sobre una barra abre un menú.

   ![El menú de una barra](../img/06-cronograma/06-menu-barra.png)

   | Opción                                     | Qué hace                                                    |
   | ------------------------------------------ | ----------------------------------------------------------- |
   | **Editar peso de …**                       | Abre el diálogo del paso 5                                  |
   | **Unir con la barra anterior / siguiente** | Junta dos barras de la actividad en una sola                |
   | **Cortar en …** / **Quitar …**             | Parte la barra en ese período, o quita el período del borde |
   | **Eliminar barra**                         | Borra la barra; la actividad queda sin esos períodos        |

Todo se **guarda al soltar**, sin botón: un indicador junto al botón de descarga muestra
_Guardando…_ y luego una marca de **Cambios guardados**.

**Si algo sale mal**

- Una actividad lleva la etiqueta **Sin asignar** → su reparto todavía no suma el 100 % de su peso
  (§6.4). Programa o ajusta sus barras hasta que desaparezca.
- _"Error al programar la actividad"_, con el motivo del servidor → el cambio no se guardó; repítelo.
- Un ítem aparece con **Sin actividad** y sin peso → ese ítem no tiene actividad en el cronograma,
  así que no hay nada que programar en su fila. El presupuesto lo señala como **Rubros sin
  actividad en cronograma** y no se podrá exportar (§5.5).

**Al terminar:** cada actividad reparte el **100 %** de su peso entre sus períodos, y la fila
**Avance acumulado** termina en **100.00 %**.

---

## 6.3 Las tres vistas <!-- P-35 · S-33 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada (son vistas de solo lectura, salvo el
Gantt, que se edita como en §6.2).

Las tres pestañas de la parte superior leen del mismo cronograma. Cambiar de pestaña actualiza la
dirección de la página (`?vista=`), así que puedes compartir el enlace a una vista concreta.

**Pasos**

1. **Gantt** — la de §6.2, donde se programa.

2. **Cronograma valorizado** — el mismo cronograma en **dinero**.

   ![Cronograma valorizado](../img/06-cronograma/09-valorizado.png)

   La tabla tiene un renglón por ítem con **Cantidad**, **Precio unitario**, **Precio total** y el
   **Monto valorizado** repartido por períodos. Al pie, cuatro filas suman por período:
   **Porcentaje parcial**, **Porcentaje acumulado**, **Monto parcial** y **Monto acumulado**.
   Un resumen reúne **Avance final**, **Monto programado**, **Porcentaje de cierre**,
   y, cuando el servidor los envía, **Total del presupuesto** y **Sin programar** (la
   parte del presupuesto que aún no está en el cronograma).

3. **Curva S** — el avance acumulado como línea.

   ![Curva S](../img/06-cronograma/10-curva-s.png)

   El eje vertical es el **porcentaje acumulado programado** y el horizontal, los períodos.
   Es **programación, no avance ejecutado**: la pantalla lo dice. Al elegir un punto, **Detalle
   del punto** muestra su período, su porcentaje y su monto acumulados; bajo la gráfica, la **Tabla
   accesible de datos de Curva S** lista los mismos valores.

**Al terminar:** nada que confirmar. Los acumulados son sumas del primer período hasta el actual, no
repetidos del parcial.

---

## 6.4 Distribución completa o incompleta <!-- P-34 · S-33 -->

**Quién puede hacerlo:** el sistema la calcula sola.

El cronograma está **completo** cuando **todas** las actividades reparten el 100 % de su peso, el
avance final es **100.00 %** y cada ítem con precio tiene al menos un período. Mientras falte algo,
queda en borrador.

**Pasos**

1. Si está en borrador, el encabezado muestra **Distribución incompleta** junto a **Cronograma**, y
   cada actividad pendiente lleva la etiqueta **Sin asignar**.

2. Junto al botón de descarga aparece un aviso como **1 actividad por asignar**. Púlsalo para ver
   cuáles son (**Completa el cronograma para descargarlo**); pulsar el nombre de una te lleva a su
   fila.

3. Completa las barras de esas actividades (§6.2).

**Al terminar:** el aviso y la etiqueta **Distribución incompleta** desaparecen. **Un cronograma en
borrador no se puede exportar** (§7.4).

---

## 6.5 Reconfigurar el cronograma <!-- P-33 · S-34 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener el cronograma creado (§6.1).

**Pasos**

1. Pulsa **Reconfigurar**, arriba a la derecha. Es el mismo diálogo de §6.1, con los valores
   actuales.

2. Cambia la **Unidad de tiempo** o el **Número de períodos** y pulsa **Reconfigurar**.

   - **Aumentar** los períodos no borra nada.
   - **Reducir** los períodos, o **cambiar la unidad** cuando ya hay avances, borra lo que quede
     fuera. El sistema nunca lo hace en silencio: antes te muestra qué perderías.

   La tabla lista cada **Actividad** (por su número de ítem), el **Período** y el **Avance** que se
   borrarían. Pulsa **Confirmar** para aplicar el cambio o **Cancelar** para dejarlo como estaba.

**Si algo sale mal**

- _"Error al configurar cronograma"_, con el motivo del servidor → corrige lo que indica.

**Al terminar:** _"Cronograma actualizado"_. Las actividades que perdieron períodos pueden quedar en
borrador (§6.4).

---

## 6.6 Alerta de desactualización <!-- P-36 · S-33 -->

**Quién puede hacerlo:** el sistema la calcula; quien lo desee pulsa **Revisar**.

El sistema compara el presupuesto actual con el que tenía el cronograma la **última vez que lo
revisaste**. Si cambió —aunque sea sin variar el total, por ejemplo al mover un ítem de capítulo—,
lo marca.

**Pasos**

1. Si el presupuesto cambió, el encabezado muestra la insignia **Desactualizado**. Al apoyar el
   puntero, dice _"El presupuesto ha cambiado desde la última revisión del cronograma."_ Encima de
   las vistas, un texto aclara: _"La vista está desactualizada respecto del presupuesto; se
   muestran los valores entregados por el servidor."_

2. Revisa el cronograma para comprobar que sigue cuadrando con el presupuesto nuevo.

3. Pulsa **Revisar**. Eso marca el cronograma como al día con el presupuesto actual.

**Al terminar:** la insignia **Desactualizado** desaparece. **Revisar** no cambia ni pesos ni
avances. Un cronograma desactualizado **sí se puede exportar**: la descarga solo lo advierte
(§7.4).
