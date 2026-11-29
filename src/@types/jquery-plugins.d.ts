/**
 * 由MediaWiki的ResourceLoader模块或OOUI在运行时挂到`jQuery`、`OO`上的成员的补充声明。
 *
 * `@types/oojs-ui`只声明了常用的接口，`jQuery UI`、`jquery.makeCollapsible`等由
 * ResourceLoader提供的插件没有类型定义，故在此声明所用到的那部分。
 */

interface JQueryUiDialog {
	(options?: Record<string, unknown>): JQuery
	(command: string, ...args: unknown[]): unknown
}

interface JQuery {
	/** `jquery.ui`模块提供的对话框 */
	dialog: JQueryUiDialog
	/** `jquery.makeCollapsible`模块提供的折叠功能 */
	makeCollapsible: (options?: Record<string, unknown>) => JQuery
}

declare namespace OO.ui {
	namespace Dialog {
		interface Prototype {
			/** OOUI在`initialize`中创建的正文容器 */
			$body: JQuery
		}
	}

	namespace Window {
		interface Prototype {
			/** 临时禁用尺寸过渡动画后执行`callback` */
			withoutSizeTransitions: (callback: () => void) => void
		}
	}

	namespace DropdownInputWidget {
		interface Props {
			/** 由该控件管理的下拉菜单 */
			dropdownWidget: DropdownWidget
		}
	}
}
