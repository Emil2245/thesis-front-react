# 2. Proyectos

Un **proyecto** es el contenedor de todo tu trabajo: los insumos, los análisis de precios
unitarios (APU), el presupuesto y el cronograma viven dentro de él. Este capítulo cubre cómo
crear un proyecto, partir de uno de ejemplo, duplicar uno tuyo, registrar quién lo
firma, ajustar los parámetros con los que el sistema calcula, y cómo eliminarlo.

Procesos cubiertos: **P-05**, **P-06**, **P-08**, **P-09**, **P-10**, **P-11**.

---

## 2.1 Ver y abrir tus proyectos <!-- P-05 · S-07 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener la sesión iniciada (ver §1.2).

Solo ves **tus** proyectos. Los de otros usuarios no aparecen en la lista ni son accesibles por
su dirección web.

**Pasos**

1. Al iniciar sesión llegas directamente a **Proyectos**. También puedes volver desde
   **Proyectos** en el menú lateral.

   ![Pantalla Proyectos](../img/02-proyectos/01-lista.png)

   La cabecera te dice cuántos proyectos tienes y cuántos están en proceso. La tabla muestra
   **Código**, **Nombre**, **Estado** y **Última modificación**.

2. Para encontrar un proyecto entre muchos, escribe en **Buscar proyecto…** o usa el filtro
   **Filtrar por estado**, que ofrece **Todos**, **Borrador**, **En proceso** y **Finalizado**.

3. Pulsa el nombre del proyecto, o **Abrir** en el menú **⋯** de su fila, para entrar.

   ![Resumen del proyecto](../img/02-proyectos/05-resumen.png)

   El resumen muestra los capítulos del presupuesto de la versión vigente, el **Total general**
   y una tarjeta **Datos del proyecto** con la dirección institucional, la fecha de inicio, el
   plazo y la descripción.

**Si algo sale mal**

- _"No hay proyectos — Crea tu primer proyecto para empezar. …"_ → todavía no has creado ninguno.
  Continúa en §2.2, o copia uno de ejemplo (§2.6).
- _"No se pudieron cargar los proyectos"_ → tus proyectos siguen ahí; pulsa **Reintentar**.
- _"Sin resultados — Ningún proyecto coincide con la búsqueda."_ → borra el texto de búsqueda o
  pon el filtro de estado en **Todos**.

**Al terminar:** estás dentro del proyecto. El menú lateral te da acceso a Insumos, APUs,
Presupuesto, Cronograma y Documentos, y todos trabajan sobre la versión que muestra la barra
superior.

---

## 2.2 Crear un proyecto <!-- P-06 · S-08 -->

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Tener a mano el plazo de ejecución de la obra y la entidad que la contrata.

**Pasos**

1. En la pantalla **Proyectos**, pulsa **Nuevo proyecto**.

   ![Botón Nuevo proyecto](../img/02-proyectos/02-boton-nuevo.png)

2. Completa el formulario. Los campos con **\*** son obligatorios.

   ![Diálogo Crear proyecto](../img/02-proyectos/03-crear-proyecto.png)

   | Campo               | ¿Obligatorio? | Formato o valores                                    | Si lo dejas vacío                         |
   | ------------------- | ------------- | ---------------------------------------------------- | ----------------------------------------- |
   | Nombre del proyecto | Sí            | Texto, hasta 200 caracteres                          | _"El nombre es obligatorio"_              |
   | Código del proceso  | No            | Texto, hasta 50 caracteres                           | Se queda vacío                            |
   | Año                 | Sí            | Número entero entre 2000 y 2100; viene con el actual | _"El año es obligatorio"_                 |
   | Entidad contratante | Sí            | Texto, hasta 200 caracteres                          | _"La entidad contratante es obligatoria"_ |
   | Dependencia         | No            | Texto, hasta 200 caracteres                          | Se queda vacía                            |
   | Plazo en            | Sí            | **Meses** · **Semanas**                              | Viene con **Meses** puesto                |
   | Duración            | Sí            | Número entero entre 1 y 600                          | _"La duración es obligatoria"_            |
   | Fecha de inicio     | No            | Fecha                                                | Se queda vacía; la fijas después          |
   | Descripción         | No            | Texto, hasta 2000 caracteres                         | Se queda vacía                            |

   Con la fecha de inicio y la duración, el formulario dice en qué fecha terminaría la obra.

3. Pulsa **Crear proyecto**. Si falta algún campo obligatorio, no se crea y lo que falta se marca en
   rojo.

Para cambiar estos datos después, abre el proyecto y pulsa **Editar**: es el mismo formulario.

**Al terminar:** el proyecto queda creado con la **versión 1** del presupuesto marcada como
vigente y los parámetros de cálculo copiados de los valores por defecto del sistema. Se abre su
pantalla de resumen. Todavía no tiene insumos, ni APUs, ni capítulos, ni cronograma.

> **El proyecto nace con la base de insumos vacía.** Para llenarla, entra en **Insumos** y usa
> **Copiar base al proyecto** o la importación por archivo CSV (ver §3.5 y §3.3).

---

## 2.3 Registrar los firmantes <!-- P-08 · S-11 -->

Los firmantes son quienes **consolidan** y **aprueban** la propuesta. Salen en la carátula de los
documentos que exportes; no intervienen en ningún cálculo.

**Quién puede hacerlo:** el dueño del proyecto.

**Antes de empezar**

- Tener el proyecto abierto (§2.1).

**Pasos**

1. En el resumen del proyecto, busca la tarjeta **Firmantes**.

   ![Tarjeta de firmantes](../img/02-proyectos/06-firmantes.png)

2. Pulsa **Agregar**.

   ![Diálogo de firmante](../img/02-proyectos/07-firmante-nuevo.png)

   | Campo  | ¿Obligatorio? | Formato o valores              | Si lo dejas vacío            |
   | ------ | ------------- | ------------------------------ | ---------------------------- |
   | Nombre | Sí            | Texto, hasta 200 caracteres    | _"El nombre es obligatorio"_ |
   | Cargo  | Sí            | Texto, hasta 200 caracteres    | _"El cargo es obligatorio"_  |
   | Rol    | Sí            | **Consolidado** · **Aprobado** | —                            |
   | Orden  | Sí            | Número entero, 1 o mayor       | —                            |

3. Pulsa **Guardar**. El firmante aparece en la tabla.

4. Para quitar uno, pulsa el icono de papelera de su fila.

**Al terminar:** los firmantes quedan guardados en el proyecto y aparecerán en la carátula de los
documentos que generes desde **Documentos** (§7).

---

## 2.4 Configurar los parámetros del proyecto <!-- P-11 · S-12 -->

Aquí decides **con qué porcentajes calcula el sistema** y **cómo se ve el APU impreso**. Es la
pantalla que más conviene revisar antes de empezar a armar precios.

**Quién puede hacerlo:** el dueño del proyecto.

**Antes de empezar**

- Tener el proyecto abierto (§2.1).
- Saber qué porcentaje de costos indirectos vas a aplicar: mientras no lo configures, el resumen
  del proyecto te lo recuerda con un aviso.

**Pasos**

1. En el menú lateral del proyecto, entra en **Parámetros**.

   ![Parámetros del proyecto](../img/02-proyectos/08-parametros.png)

   Las opciones van en tres bloques, según lo que cambian: **Cambian los precios**, **Cambian solo los
   documentos** y **Cambia solo los APU nuevos**.

2. En **Cambian los precios**, ajusta el grupo **Cálculo**. Los porcentajes se escriben como número,
   no como fracción: para un 5 %, escribe `5`.

   | Campo               | ¿Obligatorio? | Formato o valores                                  | Qué hace                                                                              |
   | ------------------- | ------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------- |
   | % Herramienta menor | Sí            | Número entre 0 y el máximo que muestra la etiqueta | Recalcula la fila de Herramienta Menor de los APUs que no tengan un porcentaje propio |
   | IVA                 | Sí            | Número entre 0 y el máximo que muestra la etiqueta | Es referencial: sale en el resumen del presupuesto y no cambia los precios            |
   | Moneda              | Sí            | **USD**                                            | No cambia los precios                                                                 |

   > Los máximos no son fijos: los define el administrador del sistema y la etiqueta de cada
   > campo te muestra el rango vigente, por ejemplo **% Herramienta menor (0–20 %)**. La
   > herramienta menor y los indirectos admiten hasta 4 decimales (por ejemplo **12.7998**); el IVA,
   > hasta 2.

3. En **Costos indirectos (CI)**, escribe el **% CI del proyecto** y pulsa **Guardar CI**: se guarda
   aparte del resto. Se aplica a todos los APUs que no tengan un CI propio.

   > Mientras **Permitir CI individual por APU** esté apagado, todos los APUs usan el porcentaje del
   > proyecto y no pueden tener uno propio (§4.5). Si lo apagas, los que tenían uno vuelven al del
   > proyecto; la pantalla te dice cuántos son. Si hay APUs con CI propio, antes de guardar el sistema
   > pregunta **¿Qué hacer con los CI propios?**

   > Si cambias el CI y pulsas **Guardar parámetros** sin haber pulsado **Guardar CI**, no se guarda
   > nada: un aviso te lleva a ese botón. Guarda el CI o deshaz el cambio.

4. En **Redondeo de los cálculos**, elige el **Perfil de redondeo**. Debajo aparece qué hace y con
   cuántos decimales queda cada paso:

   | Perfil                      | Qué hace                                                                                                |
   | --------------------------- | ------------------------------------------------------------------------------------------------------- |
   | Cada costo a 2              | Cada costo se redondea a 2 decimales antes de sumarlo. Es la regla inicial de todos los proyectos       |
   | Costo hora y cada costo a 2 | Lo mismo, y además redondea a 2 el costo hora y el total de cada rubro                                  |
   | Filas a 4                   | Filas con 4 decimales; costo directo, indirectos y precio unitario con 2                                |
   | Solo el precio final        | Los costos conservan todos sus decimales; solo se redondea el precio unitario, a 2                      |
   | Escalonado 4-3-2            | Subtotales con 4 decimales, costo directo e indirectos con 3 y precio unitario con 2                    |
   | Precio a 5 decimales        | Filas con 2 decimales y precio unitario con 5                                                           |
   | Personalizado               | Tú eliges los decimales de cada paso: sin redondear, o de 2 a 5. El precio unitario siempre se redondea |

   En **Si la cifra termina justo en 5** eliges entre **Hacia arriba: 15.425 → 15.43** y **Al par:
   15.425 → 15.42**. Cambiar de perfil no cambia esta elección.

   Debajo, la pantalla dice si la regla cumple el **modelo del SERCOP de 2026**, que pide 2 decimales
   en todos los importes. **No cumplir no es un error**: la regla inicial, **Cada costo a 2**, no
   cumple porque deja sin redondear el costo hora y el total de cada rubro.

   - Si tu proceso usa el modelo de 2026, pulsa **Usar dos decimales**: elige el perfil **Costo hora y
     cada costo a 2**, que se guarda con **Guardar parámetros**.
   - Los procesos anteriores a diciembre de 2026 pueden conservar su regla.

   > Este estado habla solo de la regla. Si hay precios importados con más de 2 decimales, el aviso
   > sale al exportar (§7.4).

5. En **Cambian solo los documentos**, el grupo **Presentación** decide cómo se imprimen los APUs:

   | Opción                               | Qué hace                                                                             |
   | ------------------------------------ | ------------------------------------------------------------------------------------ |
   | Mostrar secciones vacías             | Imprime también los cuadros sin filas, como Transporte si no lo hay                  |
   | Letra de cada sección (M, N, O, P)   | Escribe «EQUIPOS (M)» en vez de «EQUIPOS»                                            |
   | Subtotales por sección               | Cierra cada cuadro con su subtotal                                                   |
   | Subtotales al pie                    | Reúne los subtotales M, N, O y P antes del costo directo                             |
   | Nombre del proyecto en el encabezado | El APU ya lo lleva arriba; esto lo repite debajo del año                             |
   | Numerar los APU                      | Pone su número de orden delante del código, como «1 APU-001»                         |
   | Mensaje al pie                       | Texto de hasta 200 caracteres al final de cada APU y del presupuesto. Vacío, no sale |

   > Cambian los **documentos que exportas**, no la pantalla del APU.

6. En **Cambia solo los APU nuevos**, el grupo **Codificación** tiene el campo **Código de los APU
   nuevos**. Los códigos que ya existen no cambian.

   | Valor        | Qué significa                                    |
   | ------------ | ------------------------------------------------ |
   | Autogenerado | El sistema pone el código de cada APU            |
   | Manual       | Tú escribes el código al crear el APU desde cero |

7. Pulsa **Guardar parámetros**. Si cambiaste el redondeo, el sistema pregunta **¿Cambiar el redondeo
   de los cálculos?**: pulsa **Cambiar y recalcular**, o **Cancelar** para no guardar nada.

**Si algo sale mal**

- _"Mínimo 0 %"_ o _"Máximo N %"_ → el valor está fuera del rango que permite el administrador.
  Corrígelo al rango que indica la etiqueta del campo.
- _"Cambiaste los costos indirectos y no los has guardado"_ → pulsa **Guardar CI**, o vuelve a poner
  el valor anterior, y repite **Guardar parámetros**.

**Al terminar:** los parámetros quedan guardados **solo en este proyecto**; no afectan a tus
otros proyectos. Si cambiaste el % de Herramienta menor o el % de CI, los APUs se
recalculan de inmediato. Si cambiaste el redondeo, se recalculan los APUs, el presupuesto y el
cronograma de **todas las versiones** del proyecto.

---

## 2.5 Eliminar un proyecto <!-- P-10 · S-07 -->

**Quién puede hacerlo:** el dueño del proyecto.

**Antes de empezar**

- Asegúrate de que ya no lo necesitas: **se borra todo su contenido y no se puede recuperar** —
  versiones del presupuesto, APUs, insumos, cronograma, firmantes y parámetros.

**Pasos**

1. Abre el menú **⋯** del proyecto: en su fila de la pantalla **Proyectos**, o con **Más
   acciones** dentro del propio proyecto.

2. Pulsa **Eliminar**.

   ![Confirmación de borrado](../img/02-proyectos/09-eliminar.png)

3. Lee la confirmación y pulsa **Eliminar**. Si dudas, pulsa **Cancelar**.

**Al terminar:** el proyecto desaparece de la lista con todo su contenido. **La acción no se
puede deshacer.**

---

## 2.6 Empezar con un proyecto de ejemplo

Un **proyecto de ejemplo** es una obra completa que el administrador deja para copiar: insumos con
sus precios, APUs, presupuesto con cantidades, cronograma y todas sus versiones. Sirve para conocer
el sistema con datos reales o para partir de una obra parecida a la tuya.

**Quién puede hacerlo:** cualquier usuario con sesión iniciada.

**Antes de empezar**

- Que el administrador haya publicado algún ejemplo. Si no hay ninguno, los controles de esta
  sección no aparecen.

**Pasos**

1. En la pantalla **Proyectos**, pulsa **Proyectos de ejemplo**. Si todavía no tienes proyectos, los
   ejemplos están en esa misma pantalla, bajo **O empieza con un proyecto de ejemplo**.

   Cada ficha muestra el nombre, el código, el **Total**, cuántos **APU** tiene, la **Duración** y,
   si hay más de una, cuántas **Versiones**.

2. Pulsa **Crear mi copia** en el ejemplo que quieras.

3. Escribe el nombre en **Nombre de la copia**. Viene puesto el del original; admite hasta 200
   caracteres y no puede quedar vacío.

4. Elige **Qué se copia**:

   | Opción                    | Qué trae                                                                                                |
   | ------------------------- | ------------------------------------------------------------------------------------------------------- |
   | Todo                      | El proyecto completo: cantidades, cronograma y todas las versiones                                      |
   | Solo estructura y precios | Capítulos, rubros, APU e insumos de la versión vigente, con las cantidades en cero y **sin** cronograma |

5. Pulsa **Crear mi copia**. El botón dice **Copiando…** hasta que termina.

**Si algo sale mal**

- _"No se pudieron cargar los ejemplos"_ → pulsa **Reintentar**.
- _"Este ejemplo ya no está disponible"_ → el administrador lo retiró mientras lo mirabas. La lista
  se actualiza sola; elige otro.

**Al terminar:** se abre tu copia, en estado **Borrador**. Es un proyecto más de tu lista: lo editas,
lo exportas y lo eliminas como cualquier otro, y nada de lo que hagas cambia el original. No trae
firmantes; agrégalos tú (§2.3).

Los precios de la copia son los **vigentes en la base del sistema** al copiar. Un aviso dice cuántos
cambiaron respecto al ejemplo y cuántos insumos conservan el del ejemplo porque no están en esa base.
Si cambió alguno, el total no será igual al de la ficha. Después de copiar, los precios ya no se
actualizan solos.

> **Revisa cantidades y precios antes de usarla en una oferta.** Las cantidades son las de la obra
> original, no las de la tuya.

---

## 2.7 Ofrecer un proyecto como ejemplo

**Quién puede hacerlo:** solo un administrador, con sus propios proyectos. Los demás usuarios no ven
esta acción.

**Antes de empezar**

- Terminar el proyecto y revisarlo: quien lo copie se lleva lo que haya en ese momento, aunque esté
  a medio editar.

**Pasos**

1. Abre el menú **⋯** del proyecto: en su fila de la pantalla **Proyectos**, o con **Más acciones**
   dentro del propio proyecto.

2. Pulsa **Hacer disponible para copiar**, lee lo que implica y confirma con **Hacer disponible**.

3. Para dejar de ofrecerlo, abre el mismo menú, pulsa **Retirar de los ejemplos** y confirma con
   **Retirar**.

**Si algo sale mal**

- _"No se pudo guardar el cambio"_ → inténtalo de nuevo; el proyecto sigue como estaba.

**Al terminar:** el proyecto lleva la etiqueta **Disponible para copiar** en la lista y en su resumen,
que solo ves tú, y cualquier usuario puede crear su copia, con los precios vigentes de la
base del sistema (§2.6). Nadie más puede abrir ni editar tu
original, y los firmantes no se copian. Si lo retiras o lo cambias, las copias ya hechas siguen igual.

> Para cambiar un ejemplo sin que nadie se lleve una versión a medias, retíralo mientras lo editas y
> vuelve a ofrecerlo al terminar.

---

## 2.8 Duplicar un proyecto tuyo <!-- P-09 -->

Sirve para preparar una oferta parecida a otra que ya hiciste, o para probar cambios sin tocar el
original.

**Quién puede hacerlo:** el dueño del proyecto.

**Pasos**

1. Abre el menú **⋯** del proyecto: en su fila de la pantalla **Proyectos**, o con **Más acciones**
   dentro del propio proyecto.

2. Pulsa **Duplicar**. El nombre propuesto es **Copia de…** y el del original; cámbialo si quieres.

3. Elige **Qué se copia**: **Todo** o **Solo estructura y precios**, igual que en §2.6. Con **Todo**
   pasan también los firmantes.

4. Pulsa **Duplicar**. El botón dice **Copiando…** hasta que termina.

**Si algo sale mal**

- _"Este proyecto ya no existe"_ → lo eliminaste, quizá en otra pestaña. La lista se actualiza sola.

**Al terminar:** se abre la copia, en estado **Borrador**. Conserva **los precios de tu proyecto**, aunque
en la base del sistema hayan cambiado, y nada de lo que hagas en ella cambia el original.

---

## Lo que todavía no está disponible

- **Editar un proyecto** desde el botón **Editar** del resumen abre el formulario con los mismos
  campos del paso 1, más el **Estado** (Borrador · En proceso · Finalizado).
- **Descuento global** y **subir un logo** no aparecen en la interfaz: el backend consolidado no expone
  esos contratos. Para ajustar costos, edita los precios de los insumos (§3.2).
- Las opciones del grupo **Presentación**, en los parámetros del proyecto (§2.4), cambian
  los documentos exportados, pero **no la pantalla del APU**.
